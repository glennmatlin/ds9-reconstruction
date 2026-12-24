import * as T from 'three';

// Original panel envelopes, preserved in the lower-core local metre frame.
export const axialRows = Object.freeze([
  {bottom:-199.63,top:-190.10,lowerArc:.295,upperArc:.371},
  {bottom:-188.34,top:-177.08,lowerArc:.295,upperArc:.371},
  {bottom:-175.43,top:-160.82,lowerArc:.295,upperArc:.371},
]);
export const axialProfile = Object.freeze({
  root:-.12,outerShoulder:.26,outerCrown:.34,innerCrown:.29,innerReturn:.06,
  glassFront:.11,glassBack:-.10,barFront:.17,barBack:.035,
  apertureCorner:.58,outerCorner:.16,barWidth:.13,
});
const turn=Math.PI*2, facet=turn/60;
const lerp=T.MathUtils.lerp;

function bodyRow(profile,y){
  for(let i=1;i<profile.length;i++){
    const [r0,y0]=profile[i-1],[r1,y1]=profile[i];
    if(y>=y0&&y<=y1&&y1>y0){const slope=(r1-r0)/(y1-y0);return {radius:r0+slope*(y-y0),slope};}
  }
  throw Error('Axial attachment outside the nozzle body '+y);
}
function widthAt(profile,row,y){
  const width=lerp(row.lowerArc,row.upperArc,(y-row.bottom)/(row.top-row.bottom));
  return bodyRow(profile,y).radius*width/2;
}
// Exact 60-sided carrier section, with signed relief measured along the
// current facet normal. No smooth-cylinder approximation at the seats.
export function axialSurface(profile,u,y,relief){
  const {radius,slope}=bodyRow(profile,y),theta=u/radius;
  const middle=(Math.floor(theta/facet)+.5)*facet;
  const cosine=Math.cos(theta-middle),co=Math.cos(facet/2);
  const distance=(radius*co+relief*Math.hypot(1,slope*co))/cosine;
  return [distance*Math.cos(theta),y,distance*Math.sin(theta)];
}

function outline(profile,row,insetSide,insetEnd,corner,steps){
  const bottom=row.bottom+insetEnd,top=row.top-insetEnd;
  const half=y=>widthAt(profile,row,y)-insetSide;
  if(top-bottom<=2*corner||Math.min(half(bottom),half(top))<=corner)throw Error('Invalid axial aperture outline');
  const corners=[];
  for(const [cx,cy,a] of [[1,1,0],[-1,1,90],[-1,-1,180],[1,-1,270]]){
    const points=[];
    for(let i=0;i<=steps.corner;i++){
      const theta=(a+90*i/steps.corner)*Math.PI/180;
      const y=(cy>0?top-corner:bottom+corner)+corner*Math.sin(theta);
      points.push([cx*(half(y)-corner)+corner*Math.cos(theta),y]);
    }
    corners.push(points);
  }
  const result=[];
  for(let i=0;i<4;i++){
    const points=corners[i],a=points.at(-1),b=corners[(i+1)%4][0];result.push(...points);
    for(let j=1;j<steps.straight;j++)result.push([lerp(a[0],b[0],j/steps.straight),lerp(a[1],b[1],j/steps.straight)]);
  }
  return result;
}

function ringLoop(profile,row,spec,steps){
  const [relief,side,end,corner]=spec;
  return outline(profile,row,side,end,corner,steps).map(([u,y])=>axialSurface(profile,u,y,relief));
}
function finish(name,points,triangles,materials){
  const origin=new T.Vector3(...points[0]);let volume=0;
  for(const [i,j,k] of triangles){
    const a=new T.Vector3(...points[i]).sub(origin),b=new T.Vector3(...points[j]).sub(origin),c=new T.Vector3(...points[k]).sub(origin);
    if(b.clone().sub(a).cross(c.clone().sub(a)).lengthSq()<1e-12)throw Error('Degenerate axial '+name);
    volume+=a.dot(b.cross(c))/6;
  }
  if(Math.abs(volume)<1e-5)throw Error('Empty axial '+name);
  if(volume<0)for(const face of triangles)[face[1],face[2]]=[face[2],face[1]];
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  geometry.setIndex(triangles.flat());
  geometry.computeVertexNormals();
  if(materials){
    let start=0;
    for(let i=1;i<=materials.length;i++)if(i===materials.length||materials[i]!==materials[start]){
      geometry.addGroup(start*3,(i-start)*3,materials[start]);start=i;
    }
  }
  return geometry;
}

function bridge(triangles,materials,count,left,right,slot){
  for(let j=0;j<count;j++){
    const k=(j+1)%count;
    triangles.push([left+j,right+j,right+k],[left+j,right+k,left+k]);
    materials?.push(slot,slot);
  }
}

function bezel(profile,row,steps){
  const p=axialProfile;
  const specs=[
    [p.root,0,0,p.outerCorner],[p.outerShoulder,0,0,p.outerCorner],
    [p.outerCrown,.10,.10,.22],[p.innerCrown,.46,.66,p.apertureCorner],
    [p.innerReturn,.52,.72,.55],[p.root,.52,.72,.55],
  ];
  const loops=specs.map(spec=>ringLoop(profile,row,spec,steps)),count=loops[0].length;
  const points=loops.flat(),triangles=[],materials=[];
  for(let i=0;i<loops.length;i++)bridge(triangles,materials,count,i*count,((i+1)%loops.length)*count,i<3?0:1);
  return finish('bezel',points,triangles,materials);
}

function glass(profile,row,steps){
  const p=axialProfile,front=ringLoop(profile,row,[p.glassFront,.44,.64,.56],steps),back=ringLoop(profile,row,[p.glassBack,.44,.64,.56],steps);
  const count=front.length,center=(row.bottom+row.top)/2;
  const points=[...front,...back,axialSurface(profile,0,center,p.glassFront),axialSurface(profile,0,center,p.glassBack)],triangles=[];
  bridge(triangles,null,count,0,count,0);
  for(let i=0;i<count;i++){
    const j=(i+1)%count;
    triangles.push([count*2,i,j],[count*2+1,count+j,count+i]);
  }
  return finish('glazing',points,triangles);
}

function bar(profile,row,direction){
  const p=axialProfile,lo=row.bottom+1.3,hi=row.top-1.3;
  const points=[];
  for(const relief of [p.barBack,p.barFront])for(const [y,side] of [[lo,-1],[lo,1],[hi,1],[hi,-1]]){
    const u=direction*.34*(widthAt(profile,row,y)-.52)+side*p.barWidth/2;
    points.push(axialSurface(profile,u,y,relief));
  }
  const triangles=[[0,1,2],[0,2,3],[4,6,5],[4,7,6]];
  bridge(triangles,null,4,0,4,0);
  return finish('bar',points,triangles);
}

// Low detail keeps the original 12 triangles per cell. The dark side and
// back return of this closed glazing block meet the stock body directly.
// Rounded metal surrounds and the two internal bars belong to full detail.
export function axialPreviewCell(profile,row){
  const lo=row.bottom+.64,hi=row.top-.64,points=[];
  for(const relief of [-.12,.18])for(const [y,side] of [[lo,-1],[lo,1],[hi,1],[hi,-1]]){
    points.push(axialSurface(profile,side*(widthAt(profile,row,y)-.44),y,relief));
  }
  const triangles=[[0,1,2],[0,2,3],[4,6,5],[4,7,6]],materials=[1,1,0,0];
  bridge(triangles,materials,4,0,4,1);
  return finish('compact glazing',points,triangles,materials);
}

export function axialCell(profile,row){
  const steps={corner:3,straight:3};
  return {bezel:bezel(profile,row,steps),glass:glass(profile,row,steps),bars:[bar(profile,row,-1),bar(profile,row,1)]};
}

export function axialChannels(reactor,mat,profile,preview=false){
  const rows=axialRows.map(row=>preview?axialPreviewCell(profile,row):axialCell(profile,row));
  for(let col=0;col<12;col++)for(let row=0;row<3;row++){
    const angle=-col*turn/12,cells=rows[row];
    const members=preview?[['Axial channel preview',cells,[mat.glazing,mat.dark]]]:[
      ['Axial bezel',cells.bezel,[mat.dark,mat.seam]],['Axial channel',cells.glass,mat.glazing],...cells.bars.map(g=>['Axial glazing bar',g,mat.seam])
    ];
    for(const [kind,geo,material] of members){
      const mesh=new T.Mesh(geo,material);mesh.name=kind;mesh.rotation.y=angle;mesh.userData.axial={row,column:col};reactor.add(mesh);
    }
  }
}
