import * as T from 'three';

const turn = 2 * Math.PI;
const rows = [[62.22,.24],[62.70,.42],[65.34,.43],[69.23,.40],[73.42,.36],[76.85,.33],[78.94,.29],[79.34,.24]];
export const castPigment = .64;

function radiusAt(stock,height) {
  for (let i=1;i<stock.length;i++) {
    const [r0,z0]=stock[i-1],[r1,z1]=stock[i];
    if (z0<=height && height<=z1) return r0+(r1-r0)*(height-z0)/(z1-z0);
  }
  throw Error('Outside pedestal cast course');
}

function castPanel(sector,stock) {
  const positions=[],faces=[];
  const center=sector*turn/10, columns=10;
  for (const front of [true,false]) for (const [z,rise] of rows) {
    const fraction=(z-rows[0][0])/(rows.at(-1)[0]-rows[0][0]);
    const half=.280-.010*fraction, inner=half-.013;
    const angular=[-half,...Array.from({length:columns-2},(_,i)=>-inner+2*inner*i/(columns-3)),half];
    const radius=radiusAt(stock,z);
    for (const [i,offset] of angular.entries()) {
      const relief = (i === 0 || i === columns - 1) ? .24 : rise;
      const r=radius+(front?relief:-.18),a=center+offset;
      positions.push([r*Math.cos(a),z,-r*Math.sin(a)]);
    }
  }
  const layer=rows.length*columns;
  for(let row=0;row<rows.length-1;row++)for(let col=0;col<columns-1;col++) {
    const i=row*columns+col,f=[i,i+1,i+1+columns,i+columns];
    faces.push(f,[...f].reverse().map(k=>k+layer));
  }
  const ring=[...Array.from({length:columns},(_,i)=>i),
    ...Array.from({length:rows.length-1},(_,i)=>(i+1)*columns+columns-1),
    ...Array.from({length:columns-1},(_,i)=>(rows.length-1)*columns+columns-2-i),
    ...Array.from({length:rows.length-2},(_,i)=>(rows.length-2-i)*columns)];
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];faces.push([b,a,a+layer,b+layer]);}
  return {positions,faces,material:sector%3===0?'light':'hull'};
}

// The existing low inspection caps retain their dimensions. Their previous
// tilt leaves the upper rear edge above the new panel, so align the rear
// face to the actual casting plane and give each cap a buried mounting lip.
function seatInspectionCaps(ops,panels){
  ops.updateMatrixWorld(true);
  const caps=ops.children.filter(mesh=>mesh.name==='Apron inspection cap');
  const ray=new T.Raycaster(),normal=new T.Vector3();
  ray.far=20;
  for(const [sector,cap] of caps.entries()){
    const angle=sector*turn/10;
    const outward=new T.Vector3(Math.cos(angle),0,Math.sin(angle));
    const tangent=new T.Vector3(-Math.sin(angle),0,Math.cos(angle));
    const {index,attributes:{position},groups}=cap.geometry;
    const center=new T.Vector3();
    for(let i=0;i<position.count;i++)center.add(new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(cap.matrix));
    center.multiplyScalar(1/position.count);
    ray.set(outward.clone().multiplyScalar(40).setY(center.y),outward.clone().negate());
    const hit=ray.intersectObjects(panels,false)[0];
    if(!hit)throw Error('Inspection cap missing its casting seat');
    const rear=groups.find(group=>group.materialIndex===5).start;
    const corners=[0,1,2].map(i=>new T.Vector3().fromBufferAttribute(position,index.getX(rear+i)).applyMatrix4(cap.matrix));
    T.Triangle.getNormal(...corners,normal).negate();
    const pitch=n=>Math.atan2(n.y,n.dot(outward));
    const rotation=new T.Quaternion().setFromAxisAngle(tangent,pitch(hit.face.normal)-pitch(normal));
    cap.position.sub(center).applyQuaternion(rotation).add(center);
    cap.quaternion.premultiply(rotation);
    cap.updateMatrixWorld(true);
    const contact=ray.intersectObject(cap,false).at(-1);
    if(!contact)throw Error('Inspection cap lost its mounting face');
    const shift=contact.distance-hit.distance-.11;
    cap.position.addScaledVector(outward,shift);
    cap.updateMatrixWorld(true);
  }
}

export function buildPedestalCastPanels(ops,mat,stock){
  const coats=Object.fromEntries(['hull','light','bronze','dark'].map(key=>{
    const paint=mat[key].clone();
    if (key==='hull'||key==='light') paint.name='Operations cast skirt / '+mat[key].name;
    paint.color.multiplyScalar(key==='dark' ? .36 : castPigment);
    paint.roughness=.60;
    return [key,paint];
  }));
  for (const mesh of ops.children) {
    if (mesh.name==='Pedestal canted rib') mesh.material=coats.hull;
    if (mesh.name==='Pedestal apron plate') mesh.material=mesh.material===mat.light ? coats.light : coats.hull;
    if (mesh.name==='Recessed pedestal collar') mesh.material=coats.dark;
    if (mesh.name==='Apron panel edge'||mesh.name==='Apron inspection cap') mesh.material=coats.bronze;
  }
  const panels=[];
  for(let sector=0;sector<10;sector++){
    const {positions,faces,material}=castPanel(sector,stock);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions.flat(),3));
    geometry.setIndex(faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d]));
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,coats[material]);
    mesh.name='Fitted pedestal cast panel';
    ops.add(mesh);
    panels.push(mesh);
  }
  seatInspectionCaps(ops,panels);
  return panels;
}
