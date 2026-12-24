import * as T from 'three';
import {traySignature} from './dorsal-tray-finish.js';

// These five long spans reverse their entire gold-pocket field. The
// photographed span 2 and both adjoining short sections keep their hand.
export const reflectedPocketSections = [1, 5, 6, 9, 10];
const recessFamilies = ['Dorsal recesses', 'Ventral recesses'];

export function pocketReflection(section) {
  // Endpoints i*30+2.55 and i*30+26.51. Reflect about their exact bisector.
  const angle = (section*30+14.53)*Math.PI/90;
  const c = Math.cos(angle), s = Math.sin(angle);
  return new T.Matrix3().set(c,0,s, 0,1,0, s,0,-c);
}

// Select exact recess ownership while the measured groups are still named.
// The shared full-detail exporter retains its original geometry.
export function collectDockingPocketReflections(docking) {
  docking.updateWorldMatrix(true,true);
  const inverse = docking.matrixWorld.clone().invert();
  const faces = new Map();
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (const section of reflectedPocketSections) {
    const shell = docking.getObjectByName('Docking ring hull section '+(section+1));
    for (const family of recessFamilies) {
      const recess = shell?.getObjectByName(family);
      if (!recess?.isGroup) throw Error('Missing long pocket '+section+' '+family);
      recess.traverse(mesh => {
        if (!mesh.isMesh) return;
        const g = mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
        const p = g.attributes.position, ids = g.index.array;
        for (let i=0;i<ids.length;i+=3) {
          const tri = [ids[i],ids[i+1],ids[i+2]];
          a.fromBufferAttribute(p,tri[0]);
          b.fromBufferAttribute(p,tri[1]);
          c.fromBufferAttribute(p,tri[2]);
          if (c.sub(a).cross(b.sub(a)).lengthSq()<1e-15) continue;
          const key = traySignature(g,tri);
          if (faces.has(key)) throw Error('Ambiguous long pocket face '+section+' '+family);
          faces.set(key,section);
        }
        g.dispose();
      });
    }
  }
  return faces;
}

// Transport the existing corner coordinates, including the measured
// aperture engraving, panel pattern and equipment atlases. Relative seat
// geometry is reflected together; the buttons and adjacent shell stay put.
export function reflectDockingPockets(docking,source) {
  const remaining = new Map(source);
  const matrices = new Map(reflectedPocketSections.map(section => [section,pocketReflection(section)]));
  const point = new T.Vector3();
  docking.traverse(mesh => {
    if (!mesh.isMesh || !mesh.geometry.index) return;
    const g = mesh.geometry, ids = g.index.array;
    const {position,normal,beltEdgeUv} = g.attributes;
    const owners = new Int8Array(position.count).fill(-2);
    const reflected = [];
    for (let i=0;i<ids.length;i+=3) {
      const tri = [ids[i],ids[i+1],ids[i+2]];
      const signature = traySignature(g,tri);
      const section = remaining.get(signature) ?? -1;
      if (section<0 && source.has(signature)) throw Error('Duplicate installed long pocket face');
      if (section>=0) {
        remaining.delete(signature);
        reflected.push(i);
      }
      for (const id of tri) {
        if (owners[id]!==-2 && owners[id]!==section)
          throw Error('Long pocket shares an unrelated stock vertex');
        owners[id]=section;
      }
    }
    if (!reflected.length) return;
    for (let i=0;i<owners.length;i++) {
      const matrix = matrices.get(owners[i]);
      if (!matrix) {
        // The perimeter engraving continues onto four fixed sweep margins.
        // Mirror its long-span atlas coordinates there without moving any
        // pressure-shell geometry or the world-positioned fixture relief.
        if (beltEdgeUv?.getZ(i)>0.5 && matrices.has(Math.floor((1-beltEdgeUv.getY(i))*12))) {
          const u = beltEdgeUv.getX(i);
          beltEdgeUv.setX(i,(u<.5?.5:1.5)-u);
        }
        continue;
      }
      for (const attribute of [position,normal]) {
        point.fromBufferAttribute(attribute,i).applyMatrix3(matrix);
        attribute.setXYZ(i,point.x,point.y,point.z);
      }
    }
    for (const i of reflected) [ids[i+1],ids[i+2]]=[ids[i+2],ids[i+1]];
    position.needsUpdate = normal.needsUpdate = g.index.needsUpdate = true;
    if (beltEdgeUv) beltEdgeUv.needsUpdate = true;
    g.computeBoundingBox();
    g.computeBoundingSphere();
  });
  if (remaining.size) throw Error('Missing long pocket faces after compact finish: '+remaining.size);
}
