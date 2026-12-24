import {BufferGeometry, Float32BufferAttribute, Mesh, ShapeUtils, Vector2} from 'three';

// Radius from the station axis and height, in metres. The four corners
// facing each other overlap in height. Both openings stay within the
// straight part of each transverse section (24 to 76 percent of the chord).
export const sensorRims = [
  [
    [547,253.3], [544.95,256.6], [534.1,279], [523.55,298],
    [516,311], [513.8,315.8], [509.5,334], [507.8,346.7],
    [508.4,350.2], [510.7,352.1], [513.6,352.1], [516.4,350.1],
    [520.1,346.9], [531.6,332.5], [545,313.1], [553.8,299],
    [555.1,294.7], [555.5,282], [553.7,258.5], [552.6,255.5],
    [550.2,253.3],
  ],
  [
    [496,341.1], [492.5,344], [476.9,362], [466.6,374],
    [451.5,392], [433.3,410], [406.4,432], [391.3,441],
    [383.9,445.3], [383.2,447.5], [384.7,449.3], [389.9,449.3],
    [399.9,447.3], [412.2,441], [427.5,432], [457.4,410],
    [478.2,392], [495.4,374], [499.4,362], [501.6,346],
    [501.1,343.5], [499.4,341.1],
  ]
];
const floor = -1.04;

const point = ([x,y]) => new Vector2(x,y);
const faces = (loop, holes = []) => ShapeUtils.triangulateShape(loop.map(point), holes.map(row=>row.map(point)));

// Offset in the plane of the blade. The outlines wind clockwise. Keeping
// corresponding corners on every ring gives the bevel a continuous return.
function inset(loop, offset) {
  const normals = loop.map(([x,y],i) => {
    const [u,v] = loop[(i+1)%loop.length];
    return new Vector2(v-y,x-u).normalize();
  });
  return loop.map(([x,y],i) => {
    const a=normals.at(i-1), b=normals[i], k=offset/(1+a.dot(b));
    return [x+k*(a.x+b.x),y+k*(a.y+b.y)];
  });
}

function wall(g, side, sample, number) {
  const make = (name, material, vertices, indices) => {
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(vertices.flat(),3));
    if(side<0)for(let i=0;i<indices.length;i+=3)[indices[i],indices[i+1]]=[indices[i+1],indices[i]];
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const part=new Mesh(geo,material);
    part.name='Sensor pallet '+number+' '+name;
    g.add(part);
  };
  const surface = ([x,y],lift=0) => [x,y,side*(sample(y)[2]+lift)];
  return {make,surface};
}

function surround(loop, {make,surface}, mat) {
  let last=loop.map(p=>surface(p));
  for(const [name,offset,lift,material] of [
    ['rolled edge',.91,.55,mat.light], ['lip',1.55,.55,mat.hull], ['reveal',2.19,floor,mat.seam]
  ]){
    const next=inset(loop,offset).map(p=>surface(p,lift));
    const indices=[],n=next.length;
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      indices.push(i,n+i,j, j,n+i,n+j);
    }
    make(name,material,[...last,...next],indices);
    last=next;
  }
  make('bed',mat.red,last,faces(last).flat());
}

// The elevation shows two transverse divisions on the higher pallet.
// The manual detail distinguishes disks and rows of rectangular housings.
// I fitted the returns, height and spacing within the measured outlines.
function fittings({make,surface}, mat, number) {
  const hardware = (outline,top,material,label) => {
    const n=outline.length, vertices=[], indices=[];
    const face=outline.map(p=>surface(p,floor+top));
    const back=outline.map(p=>surface(p,floor-.15));
    const add=(...v)=>{
      const a=vertices.length;
      vertices.push(...v);
      for(let j=2;j<v.length;j++)indices.push(a,a+j-1,a+j);
    };
    add(...face);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      add(back[i],back[j],face[j],face[i]);
    }
    make(label,material,vertices,indices);
  };
  const block=(x,y,slope,width,length,h,m)=>{
    const c=1/Math.hypot(slope,1), s=slope*c;
    const vertices=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[
      x+(c*i*width-s*j*length)/2,y+(s*i*width+c*j*length)/2
    ]);
    hardware(vertices,h,m,'housing');
  };
  const pivot=(x,y,r)=>{
    for(const [size,h,m] of [[r,.46,mat.seam],[r*.69,.90,mat.red]]){
      const loop=Array.from({length:10},(_,j)=>{
        const a=j*Math.PI/5;
        return [x+size*Math.cos(a),y+size*Math.sin(a)];
      });
      hardware(loop,h,m,'disk');
    }
  };
  const {red,dark,seam}=mat;
  if(number===1){
    block(548,265,.20,3.1,6.3,.54,dark);
    block(546.2,273,.29,5.4,5.3,.73,red);
    block(547.2,272.7,.29,1.1,4.1,.99,seam);
    pivot(544.8,282.8,3.45);
    block(545.2,294,.54,5.7,10,.68,dark);
    block(537.4,290,.54,6.2,9.6,.80,red);
    for(let i=-1;i<=1;i++)block(537.4-i*1.08,290+i*2,.54,4.8,.79,1.09,seam);
    block(536.4,302.2,.55,19.6,.98,.95,dark);
    block(535.3,304.3,.55,19.9,.85,.86,seam);
    block(526.7,309.1,.55,7.7,12.0,.71,red);
    block(536.3,313.7,.55,7.2,11.3,.62,dark);
    block(526.9,309.4,.55,1.4,9.2,1.03,dark);
    pivot(524.2,324.1,4.48);
    block(519.4,334,.46,6.4,8,.58,seam);
    block(519.6,333.4,.46,4.7,5.1,.92,red);
    block(514.9,343,.42,3.8,5.7,.58,dark);
  }else{
    block(494.2,351.0,.50,4.0,6.9,.55,dark);
    block(489.3,361,.61,7.5,9.6,.74,red);
    block(489.2,360.3,.61,3.4,5.6,.98,seam);
    pivot(483.3,370.6,4.36);
    block(476.4,379.2,.90,14.9,1.7,.88,seam);
    for(let i=-1;i<=1;i++)block(472.7+i*3.55,384.1+i*3.2,.90,3.36,6.8,.74,red);
    block(466.2,390.4,1.0,13.6,1.1,.78,dark);
    block(460.6,396.0,1.0,6.7,10.0,.84,red);
    block(460.6,396.0,1.0,2.5,5.6,1.04,dark);
    block(452.1,403.4,1.03,10.4,5.4,.49,seam);
    for(const i of [-1,1])block(452.3+2.03*i,403.7+2.09*i,1.03,3.2,3.6,.94,red);
    pivot(440.8,413.0,4.78);
    block(432.3,420.0,1.26,7.7,1.1,.94,dark);
    block(426.1,425.1,1.31,6.8,7.2,.62,red);
    block(416.5,432.1,1.44,5.9,7.6,.80,dark);
    block(407.2,437.2,1.65,4.8,6.8,.68,red);
    block(398.2,441.8,1.95,3.3,5.9,.71,dark);
  }
}

// Reuse the original blade vertices on both edges of this strip. The
// retained skin and both wells meet edge to edge without a hidden backing.
export function sensorStrip(heights, section) {
  const first=heights.findLastIndex(y=>y<248);
  const last=heights.findIndex(y=>y>451);
  const strips=[-1,1].map(side=>{
    const index=u=>section.findIndex(([x,z])=>z===side&&x===u);
    const near=index(.24),far=index(.76);
    if(near<0||far<0||Math.abs(near-far)!==1)throw Error('Pylon side changed');
    const edge=i=>Array.from({length:last-first+1},(_,j)=>(j+first)*section.length+i);
    return {side,track:Math.min(near,far),perimeter:edge(near).concat(edge(far).reverse())};
  });
  return {
    skip: (i,j) => j>first&&j<=last&&strips.some(s=>i===s.track),
    fill(group,mat,sample,positions,indices){
      for(const {side,perimeter} of strips){
        const boundary=perimeter.map(i=>positions.slice(3*i,3*i+3));
        const ids=perimeter.slice();
        for(const [i,loop] of sensorRims.entries()){
          const part=wall(group,side,sample,i+1);
          for(const p of loop){
            ids.push(positions.length/3);
            positions.push(...part.surface(p));
          }
          surround(loop,part,mat);
          fittings(part,mat,i+1);
        }
        for(const [a,b,c] of faces(boundary,sensorRims)){
          if(side>0)indices.push(ids[a],ids[b],ids[c]);
          else indices.push(ids[a],ids[c],ids[b]);
        }
      }
    }
  };
}
