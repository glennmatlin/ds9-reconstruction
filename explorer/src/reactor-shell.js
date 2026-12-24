import * as T from 'three';
import {axialChannels} from './axial-nozzle.js';

const turn=Math.PI*2;
const stations=120;
// The vent mouths use ten facets per sector. The shoulder has no
// pierced slots and stays within 5 cm of the circular section at 96.
const shoulderStations=96;
const top=-13;
// The section names the shoulder and the power plant separately. Page 16
// specifies the lower core maximum. The dish diameter is a fit to the
// miniature, cross-checked against the two manual elevations.
export const lowerMaximum=92.23;
export const dishRadius=73.4;
export const rimHeight=-132.55;
export const drumRadius=28.80;
export const seatRadius=60;
export const surgeRadius=28.35;

// The wide shoulder carries the horizontal tanks on 30. The six smaller
// wells run through the narrower central drum to the floor on 32. Below
// their bases only the shafts and the central spine cross the scallop.
export const lowerProfile=[
  [0,-118.62],[24.02,-118.62],[24.02,-118.31],[26.10,-117.92],
  [drumRadius,-117.65],[drumRadius,-109.76],[26.36,-107.54],[21.53,-106.28],
  [17.2,-105.85],[17.2,-102.42],[20.65,-102.06],[surgeRadius,-99.95],
  [surgeRadius,-93.41],[28.74,-93.17],[29.24,-92.54],[29.24,-87.14],
  [28.95,-86.64],[surgeRadius,-86.36],[surgeRadius,-84.49],[36.75,-84.45],
  [42.95,-84.28],[43.16,-83.42],[43.19,-80.03],[43.48,-75.62],
  [47.82,-75.62],[49.64,-75.08],[51.29,-74.12],[52.95,-73.42],
  [56.65,-72.12],[57.2,-70.54],[60.15,-67.05],[60.36,-65.2],
  [61.42,-64.6],[62.20,-60.58],[67.92,-59.85],[69.04,-59.02],
  [69.69,-57.57],[73.7,-57.20],[76.6,-55.52],[77.12,-53.05],
  [80.98,-52.46],[82.44,-51.02],[83.16,-48.54],[83.32,-46.63],
  [86.92,-45.89],[88.10,-43.43],[88.31,-41.96],[90.66,-40.15],
  // The water gallery reaches R91.19 above the lift landings, so
  // carry the pressure wall outside it until the roof clears the tanks.
  [91.44,-37.68],[91.44,-29.12],[91.93,-27.76],[91.93,-16.04],[91.44,-15.22],[90.2,top],
];

// Both the long fluted shaft and the smaller bulb sit between the same
// two skins. The last point buries the entire top edge in the eave.
const supportProfile=[
  [5.55,-118],[5.52,-116.62],[4.49,-113.75],[3.24,-112.25],
  [1.88,-112.14],[1.85,-110.12],[3.19,-109.13],[4.25,-106.49],
  [4.4,-103.13],[4.3,-99.40],[3.77,-97.86],[2.26,-94.39],
  [2.25,-92.85],[3.36,-91.31],[3.55,-85.19],[3.92,-82.62],
  [4.95,-80.34],[4.95,-68.86],[4.61,-67.91],[3.68,-67.18],
  [3.62,-63.14],[3.99,-62.24],[4.11,-61.60],[4.12,-55.12],
];

// The two photographs both give a projected outer mouth near 0.84 of
// the saucer radius. The slots are divided into two banks by a central rib.
export const grilleCount=12;
export const grillePhase=-3*turn/stations;
export const grilleStart=33.40;
export const grilleEnd=61.28;
export const slatPitch=(grilleEnd-grilleStart)/18.32;
export const apronY=r=>-159.2+(r-grilleStart)*.366;
export const pocket=1.50;
export const dishProfile=[
  [21.11,-163.9],[23.87,-163.14],[29.51,-160.81],
  [grilleStart,apronY(grilleStart)],[grilleStart,apronY(grilleStart)+pocket],
  [grilleEnd,apronY(grilleEnd)+pocket],[grilleEnd,apronY(grilleEnd)],
  [65.08,-147.04],[70.55,-142.58],[72.22,-140.82],[72.55,-139.93],
  [72.66,-137.15],[72.78,-127.64],[71.89,-125.94],[70.26,-123.32],
  [65.95,-117.96],[60.2,-117.67],[39.65,-117.10],[32.2,-116.96],
  [30.18,-117.61],[0,-117.61],
];

function piece(parent,material,name,faces){
  const geometry=new T.BufferGeometry(),coords=[],indices=[];
  for(const [a,b,c,d] of faces){
    const i=coords.length/3;
    coords.push(...a,...b,...c,...d);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;parent.add(mesh);
}


// Keep the circular tangent smooth across sectors, with a separate normal
// on either side of every profile break. The source rings stay editable.
function machined(mesh){
  const geometry=mesh.geometry;
  const {points,segments}=geometry.parameters;
  const positions=[],normals=[],indices=[];
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j];
    const dr=b.x-a.x,dy=b.y-a.y,s=1/Math.hypot(dr,dy);
    for(let k=0;k<=segments;k++){
      const angle=k*turn/segments,v=Math.sin(angle),w=Math.cos(angle);
      const first=positions.length/3;
      for(const {x,y} of [a,b]){
        positions.push(v*x,y,w*x);
        normals.push(v*dy*s,-dr*s,w*dy*s);
      }
      if(k<segments)indices.push(first,first+2,first+1,first+1,first+2,first+3);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geometry.deleteAttribute('uv');
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return mesh;
}

// A single strip per side keeps the guide continuous through each bend.
// The ends bury in the support casting and the shoulder.
function returnLine(parent,material,path,angle,base,at){
  const ring=([r,y])=>Array.from({length:6},(_,j)=>{
    const t=j*turn/6;
    return at(r+.39*Math.cos(t),y,angle).add(base)
      .add(at(.39*Math.sin(t),0,angle+turn/4));
  });
  const rows=path.map(ring),faces=[];
  for(let k=1;k<rows.length;k++)for(let i=0;i<6;i++){
    const j=(i+1)%6;
    faces.push([rows[k-1][i],rows[k][i],rows[k][j],rows[k-1][j]]);
  }
  piece(parent,material,'Support return',faces);
}

// The hatches in the oblique view come in pairs between supporting
// posts. Reference every layer to the curved dish, including the short
// steep bevel at the outboard end of the hatch.
const crown=dishProfile.slice(12,19).reverse();
function crownY(r){
  const next=crown.findIndex(([x])=>x>=r);
  if(next<1)throw Error('Outside the fusion dish cap at '+r);
  const [a,y]=crown[next-1],[b,z]=crown[next];
  return y+(r-a)*(z-y)/(b-a);
}

const hatchRibRadii=[38.35,43.89,49.39,54.89,60.39,65.48];
const hatchRibSection=[
  [-.43,-.10],[-.43,.06],[-.33,.36],[-.19,.76],
  [.19,.76],[.33,.36],[.43,.06],[.43,-.10],
];
const supports=Array.from({length:6},(_,i)=>
  new T.Vector2(seatRadius*Math.cos(i*turn/6),seatRadius*Math.sin(i*turn/6)));
function supportDistance(x,z){
  return Math.min(...supports.map(axis=>Math.hypot(x-axis.x,z-axis.y)));
}

// The film raises the existing cast hatch skin by 65% of its relief.
// Apply that same local refit before placing the native browser ribs.
function refitHatchStock(stock){
  for(const mesh of stock){
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i), r=Math.hypot(x,z);
      if(r<=32.65||r>=70.25||y<=-125.50||y>=-114.50||supportDistance(x,z)<6.65)continue;
      const relief=y-crownY(r);
      if(relief>.19&&relief<1.21)p.setY(i,y+.65*relief);
    }
    p.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingSphere();
  }
}

// Each projected hatch triangle belongs to a small set of XZ cells.
// A vertical contact ray can only reach the triangles in its own cell.
function hatchSeat(mesh){
  const {index,attributes:{position}}=mesh.geometry,bins=new Map(),cell=6;
  const key=(x,z)=>x+','+z;
  const bucket=value=>Math.floor(value/cell);
  for(let i=0;i<index.count;i+=3){
    const [a,b,c]=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(position,index.getX(i+k)));
    const normal=T.Triangle.getNormal(a,b,c,new T.Vector3()).y;
    const triangle={a,b,c,normal};
    const x0=bucket(Math.min(a.x,b.x,c.x)),x1=bucket(Math.max(a.x,b.x,c.x));
    const z0=bucket(Math.min(a.z,b.z,c.z)),z1=bucket(Math.max(a.z,b.z,c.z));
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const id=key(x,z);
      if(!bins.has(id))bins.set(id,[]);
      bins.get(id).push(triangle);
    }
  }
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),hit=new T.Vector3();
  return point=>{
    ray.origin.copy(point);
    let height=-Infinity,normal=0;
    for(const triangle of bins.get(key(bucket(point.x),bucket(point.z)))??[]){
      if(ray.intersectTriangle(triangle.a,triangle.b,triangle.c,true,hit)&&
         point.y-hit.y<=16&&hit.y>height){
        height=hit.y;
        normal=triangle.normal;
      }
    }
    return {height,normal};
  };
}

function hatchRelief(reactor,material,at){
  const stock=reactor.children.slice();
  refitHatchStock(stock);
  const seat=hatchSeat(stock.find(mesh=>mesh.name==='Paired feed hatches'));
  const positions=[],indices=[];
  const columns=hatchRibSection.length,rows=9;
  for(let i=0;i<6;i++)for(const sign of [-1,1]){
    const axis=(i+.5)*turn/6+sign*.192;
    for(const radius of hatchRibRadii){
      const first=positions.length/3;
      for(let j=0;j<rows;j++){
        // Convert the film's Z-up angular order to the native Y-up frame.
        const angle=-(axis+.101*(j/4-1));
        const taper=j===0||j===8?.27:j===1||j===7?.87:1;
        for(const [offset,lift] of hatchRibSection){
          const point=at(radius+offset*(radius>65?.83:1),-110.5,angle);
          const {height,normal}=seat(point);
          if(normal<.90||height-crownY(Math.hypot(point.x,point.z))<.40)
            throw Error('Reactor rib has no raised titanium hatch seat at '+point.toArray());
          const y=height+lift*taper;
          if(supportDistance(point.x,point.z)-6.65<.75||y< -119.12)
            throw Error('Reactor rib leaves the protected hatch region at '+point.toArray());
          positions.push(point.x,y,point.z);
        }
      }
      for(let row=0;row<rows-1;row++)for(let k=0;k<columns;k++){
        const a=first+row*columns+k,b=first+row*columns+(k+1)%columns;
        indices.push(a,b,b+columns,a,b+columns,a+columns);
      }
      const last=first+(rows-1)*columns;
      for(let k=1;k<columns-1;k++)indices.push(first,first+k+1,first+k,last,last+k,last+k+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Fluted feed hatch castings';
  reactor.add(mesh);
}

function serviceHatches(reactor,mat,{at,panel}){
  const plates=[],edges=[],ribs=[];
  const hatchRows=[
    // radius, angular half-width, height above the pressure shell
    [32.68,.105,-.31],[33.71,.126,.45],[39.65,.141,.72],
    [60.20,.151,1.16],[65.95,.151,1.11],[69.47,.132,.91],[70.18,.113,-.34],
  ];
  function draw(rows,angle,facets,body){
    let last;
    for(const [r,w,h] of rows){
      const row=Array.from({length:facets+1},(_,i)=>
        at(r,crownY(r)+h,angle+w*(2*i/facets-1)));
      if(last){
        for(let q=0;q<facets;q++)body.push([last[q],last[q+1],row[q+1],row[q]]);
        for(const k of [0,facets]){
          const a=last[k],b=row[k];
          const wall=[a,b,b.clone(),a.clone()];
          wall[2].y-=1.58;
          wall[3].y-=1.58;
          edges.push(k?wall:wall.reverse());
        }
      }
      last=row;
    }
  }
  for(let i=0;i<6;i++){
    const a=(i+.5)*turn/6;
    for(const s of [-1,1]){
      const bearing=a+s*.192;
      draw(hatchRows,bearing,5,plates);
      for(const r of [37.50,43.04,48.54,54.04,59.54,64.74]){
        const j=hatchRows.findIndex(([x])=>x>r);
        const [lo,u,h]=hatchRows[j-1],[hi,v,k]=hatchRows[j];
        const t=(r-lo)/(hi-lo),w=2*(u+t*(v-u))-.031;
        const y=crownY(r)+h+t*(k-h);
        panel(reactor,mat.dark,'Reactor feed recess',[r+.31,y+.071],[r-.31,y+.083],
          bearing,w,w,4);
      }
      draw([[33.08,.012,-.12],[34.22,.020,.59],[39.65,.024,.85],
        [51.45,.016,.62],[52.61,.012,-.14]],a+s*.449,1,ribs);
    }
  }
  piece(reactor,mat.hull,'Paired feed hatches',plates);
  piece(reactor,mat.dark,'Feed hatch returns',edges);
  piece(reactor,mat.light,'Cap raised web',ribs);
}

function structure(reactor,mat,{at,shell,box,rib,panel},shoulderSegments,includeHatchRelief){
  serviceHatches(reactor,mat,{at,panel});
  if(includeHatchRelief)hatchRelief(reactor,mat.hull,at);
  const thermal=shell(reactor,mat.hull,'Angular lower shoulder and neck',lowerProfile,shoulderSegments);
  machined(thermal);
  shell(reactor,mat.light,'Lower core shoulder rim',[
    [90.90,-38.35],[lowerMaximum,-37.89],[lowerMaximum,-37.37],[91.39,-36.92]
  ],shoulderSegments);
  // Seat the expansion rings on their actual conical courses.
  for(const [y,h] of [[-110.82,.28],[-103.02,.26],[-92.37,.31],[-87.54,.28],[-81.3,.26],
    [-71.92,.36],[-63.87,.37],[-58.86,.33],[-54.57,.32],[-48.44,.37],
    [-44.95,.31],[-39.92,.34],[-29.4,.35]]){
    const index=lowerProfile.findIndex(([,height])=>height>y);
    const [a,b]=lowerProfile[index-1],[c,d]=lowerProfile[index];
    const r=a+(c-a)*(y-b)/(d-b)+.092;
    shell(reactor,mat.dark,'Recessed circumferential joint',[[r,y],[r+(c-a)*h/(d-b),y+h]],shoulderSegments);
  }
  for(let i=0;i<12;i++){
    const angle=(i+.5)*turn/12;
    // Three pairs of access grilles straddle alternate strut axes.
    // Six taper seams run midway between the supports.
    if(i%2===0)for(let j=20;j<lowerProfile.length-5;j++){
      const [r0,y0]=lowerProfile[j],[r1,y1]=lowerProfile[j+1];
      const h=r1>r0?-.058:.058;
      panel(reactor,mat.dark,'Radial shoulder joint',[r0+.06,y0+h],[r1+.06,y1+h],angle+turn/24,.005,.005,1);
    }
    panel(reactor,mat.dark,'Drum crown division',[20.72,-102.13],[28.40,-100.01],
      angle,.013,.011,1);
    // The exposed crown of the air gallery carries short, paired
    // covers. Follow the break in the pressure wall under each pair.
    for(const side of [-1,1]){
      const a=angle+side*.119;
      panel(reactor,mat.dark,'Collar recess',[28.91,-109.72],[26.47,-107.42],a,.221,.206,3);
      panel(reactor,mat.dark,'Collar recess',[26.47,-107.42],[23.41,-106.63],a,.206,.201,3);
      panel(reactor,mat.hull,'Collar panel',[28.81,-109.35],[26.55,-107.35],a,.187,.174,3);
      panel(reactor,mat.hull,'Collar panel',[26.55,-107.35],[24.07,-106.61],a,.174,.172,3);
    }
    for(let j=11;j<(i%2?15:18);j++){
      const [r0,y0]=dishProfile[j],[r1,y1]=dishProfile[j+1];
      panel(reactor,mat.dark,'Dish radial joint',[r0+.04,y0+.058],[r1+.04,y1+.058],
        angle+turn/24,.009,.009,1);
    }
  }
  for(let i=0;i<6;i++){
    // Frames 2 and 3 place the supports on the six arms. Phasing them
    // between the arms made the near and far pairs hide one another.
    const theta=i*turn/6;
    const support=machined(shell(reactor,mat.hull,'Reactor collar support',supportProfile,12));
    support.position.copy(at(seatRadius,0,theta));
    const base=support.position;
    rib(reactor,mat.dark,'Support boss seat',
      at(3.06,-86.47,theta).add(base),at(3.80,-86.47,theta).add(base),1.52,1.38,12);
    rib(reactor,mat.hull,'Support inspection cap',
      at(3.73,-86.47,theta).add(base),at(3.97,-86.47,theta).add(base),1.24,1.13,12);
    for(let j=0;j<12;j++){
      const angle=(j+.5)*turn/12+theta;
      box(reactor,mat.light,'Fluted upper sleeve',4.91,-74.60,angle,2.17,11.13,.53)
        .position.add(base);
    }
    for(const sign of [-1,1]){
      const wire=theta+sign*turn/4;
      const path=[[5.33,-117.92],[5.33,-97.60],[5.04,-96.18],
        [5.04,-82.44],[5.89,-80.94],[5.89,-69.64],[4.8,-68.34],[4.8,-57.51]];
      returnLine(reactor,mat.hull,path,wire,base,at);
      for(const y of [-115.84,-65.79])rib(reactor,mat.dark,'Guide foot',
        at(3.39,y,wire).add(base),at(5.43,y,wire).add(base),.47,.47,5);
    }
    for(const [r,y,h] of [[4.38,-104.22,.42],[4.37,-100.51,.41],
      [3.73,-66.24,.42],[3.73,-64.22,.36]]){
      const collar=shell(reactor,mat.dark,'Support joint',[[r+.15,y],[r+.15,y+h]],12);
      collar.position.copy(base);
    }
    // The stepped corbel belongs to the shoulder, between the column feet.
    const angle=theta+turn/12;
    panel(reactor,mat.dark,'Drum inset',[29.31,-92.03],[29.31,-87.82],angle,.471,.471,9);
    for(let k=-4;k<=4;k++)box(reactor,mat.light,'Drum rib',29.46,-89.94,angle+k*.049,
      1.07,3.97,.52);
    const run=[[50.66,-75.17],[56.9,-72.45],[61.12,-66.88],[62.91,-61.06],[68.84,-59.74],[73.52,-56.56]];
    for(const s of [-1,1]){
      for(let k=1;k<run.length;k++)rib(reactor,mat.light,'Return corbel',
        at(...run[k-1],angle+s*.023),at(...run[k],angle+s*.023),.86,.86,5);
    }
  }
  // The shoulder in view 4 has sparse groups of metal covers in its top
  // course. Only the lower rows have small points of light.
  for(let i=0;i<12;i++){
    const angle=i*turn/12;
    if(i%4===2){
      // A round fitting sits above the support in both close views.
      // The recessed grille on either side spans about ten degrees.
      const landing=shell(reactor,mat.hull,'Shoulder socket lip',
        [[2.26,91.30],[2.05,91.94],[.61,92.03],[.61,91.50]],12);
      landing.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),at(1,0,angle));
      landing.position.y=-33.27;
      const bed=new T.Mesh(new T.CircleGeometry(.61,12),mat.seam);
      bed.position.copy(at(91.51,-33.27,angle));
      bed.rotation.y=Math.PI/2-angle;
      bed.name='Shoulder service socket';
      reactor.add(bed);
      for(const side of [-1,1]){
        const bearing=angle+side*turn*.047;
        panel(reactor,mat.dark,'Inspection panel bed',[91.53,-36.56],[91.53,-29.91],bearing,.18,.18,7);
        for(let row=0;row<2;row++)for(let col=0;col<6;col++){
          const a=bearing+(col-2.5)*.0295,y=-34.82+row*3.14;
          panel(reactor,mat.light,'Inspection panel',[91.72,y-1.40],[91.72,y+1.40],a,.027,.027,1);
        }
      }
    }
    for(const [r,y,slope] of [[91.23,-39.01,.309],[88.39,-42.52,.14],[83.28,-48.43,.084],
      [77.34,-54.01,.21],[69.52,-58.61,.45]]){
      for(let k=0;k<9;k++){
        if((k+3*i+Math.floor(-y))%7===0)continue;
        const a=angle+(k-4)*.053+(i%2)*.012;
        const d=k%3===1?.82:.52;
        const lit=(7*k+3*i+Math.floor(-y))%11;
        panel(reactor,!lit?mat.lamp:lit===2?mat.glazing:mat.dark,'Lower-tier window',
          [r-slope*d/2,y-d/2],[r+slope*d/2,y+d/2],a,d/r,d/r,1);
      }
    }
  }
}

function vents(reactor,mat,{at,shell,band,panel}){
  machined(shell(reactor,mat.hull,'Fusion reactor saucer and dish',dishProfile,stations));
  band(reactor,mat.hull,'Fusion saucer outer rim',dishRadius,rimHeight-5.25,rimHeight-4.4,stations);
  const divisions=[],rakes=[],lips=[],sides=[],linings=[],edges=[];
  const polar=(r,a,y=0)=>at(r,apronY(r)+y,a);
  const half=turn/40,step=turn/stations;
  function strip(faces,r0,r1,a,b,y0,y1){
    faces.push([polar(r0,a,y0),polar(r1,a,y1),polar(r1,b,y1),polar(r0,b,y0)]);
  }
  for(let i=0;i<grilleCount;i++){
    const theta=turn*i/grilleCount+grillePhase;
    const start=theta-half;
    // Four uninterrupted shoulder facets alternate with six in the throat.
    for(let j=0;j<4;j++){
      const a=theta+half+j*step;
      strip(lips,grilleStart,grilleEnd,a,a+step,0,0);
    }
    for(const s of [-1,1]){
      const a=theta+s*half;
      const face=[polar(grilleStart,a),polar(grilleEnd,a),polar(grilleEnd,a,pocket),polar(grilleStart,a,pocket)];
      sides.push(s<0?face:face.reverse());
    }
    for(let j=0;j<6;j++){
      const a=start+j*step;
      strip(linings,grilleStart,grilleEnd,a,a+step,pocket-.027,pocket-.027);
      for(let k=0;k<18;k++){
        const r=grilleStart+(.23+k)*slatPitch;
        strip(rakes,r,r+.55*slatPitch,a,a+step,1.49,.43);
      }
    }
    strip(divisions,grilleStart,grilleEnd,theta-.009,theta+.009,.171,.171);
    for(const s of [-1,1]){
      const a=theta+s*.009;
      const face=[polar(grilleStart,a,.17),polar(grilleEnd,a,.17),polar(grilleEnd,a,1.49),polar(grilleStart,a,1.49)];
      divisions.push(s>0?face:face.reverse());
    }
    // A hinge separates each group of six doors. The grilles below
    // have a different pitch and are offset from these seams.
    for(let j=0;j<3;j++){
      const index=3*i+j,side=index%6;
      const a=(index-2.5)*turn/36;
      const offset=side===0?.008:side===5?-.008:0;
      const middle=a+offset,arc=.170-Math.abs(offset)*2;
      const top=rimHeight+4.91,bottom=rimHeight-4.84;
      panel(reactor,mat.hull,'Reactor rim access plate',
        [dishRadius,bottom],[dishRadius,top],middle,arc,arc,4);
      for(const s of [-1,1]){
        const t=middle+s*arc/2;
        const point=(r,y)=>at(r,y,t);
        edges.push([point(72.36,bottom),point(dishRadius,bottom),point(dishRadius,top),point(72.36,top)]);
        for(const y of [bottom+.91,top-.87])panel(reactor,mat.dark,'Latch seat',
          [dishRadius+.054,y-.22],[dishRadius+.054,y+.22],t-s*.011,.006,.006,1);
      }
      for(const y of [top,bottom])panel(reactor,mat.hull,'Rolled door rim',
        [72.44,y],[dishRadius,y],middle,arc,arc,4);
      if(!side){
        const t=a-turn/72;
        panel(reactor,mat.dark,'Expansion gap',[72.95,bottom],[72.95,top],t,.037,.037,1);
        panel(reactor,mat.hull,'Hinge bridge',[73.21,rimHeight-1.07],[73.21,rimHeight+1.07],t,.043,.043,2);
      }
    }
    panel(reactor,mat.dark,'Radial service seam',[23.94,-163.24],[grilleStart,-159.31],
      theta+turn/24,.011,.007,1);
  }
  piece(reactor,mat.hull,'Access plate returns',edges);
  piece(reactor,mat.hull,'Grille carrier',lips);
  piece(reactor,mat.dark,'Recess side cheeks',sides);
  piece(reactor,mat.seam,'Deep grille wells',linings);
  piece(reactor,mat.hull,'Oblique grille slats',rakes);
  piece(reactor,mat.hull,'Bank dividers',divisions);
}

// Three tapered rows meet in a rounded toe under the annular return.
export const exhaustProfile=[
  [0,-207.10],[2.71,-206.54],[4.65,-205.64],[6.22,-204.22],
  [7.24,-202.65],[7.56,-201.22],[9.05,-201.20],[9.39,-200.06],
  [10.06,-188.81],[10.89,-175.91],[11.76,-158.58],
];
function cone(reactor,mat,{shell,band,panel},preview,includeHatchRelief){
  shell(reactor,mat.dark,'Exhaust nozzle body',exhaustProfile,60);
  shell(reactor,mat.dark,'Recessed throat',[
    [11.59,-159.72],[18.41,-159.72],[19.11,-160.54],[19.64,-163.09],[21.11,-163.9]
  ],stations);
  band(reactor,mat.dark,'Skirt bead',9.32,-201.27,-200.56,60);
  if(preview||includeHatchRelief){
    axialChannels(reactor,mat,exhaustProfile,preview);
    return;
  }
  // Preserve the exact legacy GLB intake used by Blender's late axial fitting.
  for(let i=0;i<12;i++){
    const angle=turn*i/12;
    for(const [r0,y0,r1,y1] of [[9.57,-199.63,10.18,-190.10],
      [10.26,-188.34,11.00,-177.08],[11.14,-175.43,11.78,-160.82]]){
      panel(reactor,mat.seam,'Recessed channel bezel',[r0,y0],[r1,y1],angle,.295,.371,3);
      panel(reactor,mat.glazing,'Axial channel',[r0+.11,y0+.52],[r1+.016,y1-.54],
        angle,.224,.302,3);
    }
  }
}

export function buildReactor(parent,mat,helpers,preview=false,includeHatchRelief=!preview){
  const root=helpers.assembly(parent,'Lower core and fusion reactor');
  // Sixty facets preserve the room clearance under the closed thermal collar.
  structure(root,mat,helpers,preview ? 60 : shoulderStations,includeHatchRelief);
  vents(root,mat,helpers);
  cone(root,mat,helpers,preview,includeHatchRelief);
}
