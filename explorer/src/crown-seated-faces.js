import { Box3, Vector3 } from 'three';

// Only these named, fixed fittings on the Ops crown overlap another
// closed solid. A face that can be seen through a recess is kept.
const backings = new Map([
  ['Receiver cooling rib', ['Recessed receiver cheek']],
  ['Crown equipment drum', ['Crown equipment base']],
  ['Recessed crown equipment housing', ['Crown equipment base']],
  ['Crown equipment housing slots', ['Recessed crown equipment housing']],
  ['Stem ferrule', ['Deck socket']],
  ['Blade stem', ['Stem ferrule', 'Tall communications blade', 'Secondary communications blade', 'Short communications blade']],
  ['Blade face', ['Tall communications blade', 'Secondary communications blade', 'Short communications blade']],
  ['Blade edge strip', ['Tall communications blade', 'Secondary communications blade', 'Short communications blade']],
  ['Blade clamp', ['Tall communications blade', 'Secondary communications blade', 'Short communications blade']],
  ['Transponder face', ['Transponder barrel']],
  ['Transponder barrel', ['Transponder spine']],
  ['Communications mast', ['Mast sleeve', 'Mast socket']],
  ['Antenna feed', ['Transponder spine', 'Mast socket']],
]);

function triangles(mesh) {
  const geometry=mesh.geometry,position=geometry.attributes.position;
  const points=Array.from({length:position.count},(_,i)=>
    new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld));
  const index=geometry.index?.array??Array.from({length:position.count},(_,i)=>i);
  return {points,index,bounds:new Box3().setFromPoints(points)};
}

const vertexKey=point=>point.toArray().map(v=>Math.round(v*1e5)).join(',');

// Check the actual triangles, including rotated cheek slopes and tapered
// cylinders. The enclosing mesh must be closed and convex. An AABB alone
// is insufficient for a rounded or angled casting.
function closedConvex(surface) {
  const {points,index}=surface;
  const vertices=[...new Map(points.map(p=>[vertexKey(p),p])).values()];
  const center=vertices.reduce((sum,p)=>sum.add(p),new Vector3()).divideScalar(vertices.length);
  const edges=new Map(),planes=[];
  for(let i=0;i<index.length;i+=3){
    const a=points[index[i]],b=points[index[i+1]],c=points[index[i+2]];
    const normal=b.clone().sub(a).cross(c.clone().sub(a));
    if(normal.lengthSq()<1e-15)continue;
    normal.normalize();
    if(normal.dot(center.clone().sub(a))>0)normal.negate();
    const offset=normal.dot(a);
    if(vertices.some(v=>normal.dot(v)>offset+1e-5))return null;
    if(!planes.some(p=>p.normal.distanceToSquared(normal)<1e-12&&Math.abs(p.offset-offset)<1e-5)){
      planes.push({normal,offset});
    }
    const keys=[vertexKey(a),vertexKey(b),vertexKey(c)];
    for(let j=0;j<3;j++){
      const edge=[keys[j],keys[(j+1)%3]].sort().join('|');
      edges.set(edge,(edges.get(edge)??0)+1);
    }
  }
  if(!edges.size||[...edges.values()].some(count=>count!==2))return null;
  return planes;
}

function contains(point,host) {
  // Require a full millimetre inside every actual enclosing plane, so
  // rounding at shared faces or just-touching trim cannot lose a surface.
  return host.bounds.containsPoint(point)&&
    host.planes.every(({normal,offset})=>normal.dot(point)<offset-.001);
}

// Fixed fittings only. Use this on the browser's crown before batching,
// never on the full-detail model. Retain the original surface normals and
// all attributes; don't recalculate smoothing across the new boundary.
export function omitCrownSeatedFaces(core,record) {
  const crown=core.getObjectByName('Ops and communications crown');
  if(!crown)throw Error('Ops crown missing');
  crown.updateWorldMatrix(true,true);
  const candidates=[];
  const hosts=new Map();
  crown.traverse(mesh=>{
    if(!mesh.isMesh||!backings.has(mesh.name))return;
    const siblings=mesh.parent.children.filter(o=>o.isMesh&&backings.get(mesh.name).includes(o.name)&&
      o!==mesh&&!Array.isArray(o.material)&&!o.material.transparent&&o.material.opacity===1);
    const enclosing=siblings.flatMap(other=>{
      if(!hosts.has(other)){
        const surface=triangles(other);
        const planes=closedConvex(surface);
        hosts.set(other,planes?{...surface,planes,mesh:other}:null);
      }
      const host=hosts.get(other);
      return host?[host]:[];
    });
    candidates.push({mesh,surface:triangles(mesh),enclosing});
  });
  let removed=0;
  for(const {mesh,surface,enclosing} of candidates){
    const {points,index,bounds}=surface;
    const possible=enclosing.filter(host=>host.bounds.intersectsBox(bounds));
    if(!possible.length)continue;
    const kept=[];
    for(let i=0;i<index.length;i+=3){
      const ids=[index[i],index[i+1],index[i+2]],corners=ids.map(id=>points[id]);
      const backing=possible.find(host=>corners.every(p=>contains(p,host)));
      if(backing){
        removed++;
        if(record)record({mesh,backing,corners});
      } else kept.push(...ids);
    }
    if(kept.length!==index.length){
      // Several source boxes share one stock geometry. Replacing this
      // object's index must never affect the generator's other instances.
      const copy=mesh.geometry.clone();
      copy.setIndex(kept);
      copy.clearGroups();
      mesh.geometry=copy;
    }
  }
  return removed;
}
