import {BufferGeometry, Float32BufferAttribute} from 'three';
import sill from '../blender/src/exterior-ops-sill.json' with {type:'json'};
import {lookout,sightAngles} from './lookout-band.js';

// Keep the historic pressure facets and the fifty panes. Reuse both
// material batches for the seated castings and their recessed arches.
function geometry(triangles) {
  const points=[];
  for(const theta of sightAngles.flat()) {
    const vertices=sill.radiusHeightOffset.map(([r,height,offset])=>
      [r*Math.cos(theta-offset),height,r*Math.sin(theta-offset)]);
    for(const face of triangles)for(const index of face)points.push(...vertices[index]);
  }
  const result=new BufferGeometry();
  result.setAttribute('position',new Float32BufferAttribute(points,3));
  result.setIndex(Array.from({length:points.length/3},(_,i)=>i));
  result.computeVertexNormals();
  return result;
}

export function fitOpsSill(deck,m) {
  if(sill.bays!==lookout.bays||sill.pitch!==lookout.pitch)throw Error('Gallery survey changed');
  const body=deck.getObjectByName('Gallery arch pockets');
  const trim=deck.getObjectByName('Gallery arch bevels');
  if(body?.geometry.index.count!==1200||trim?.geometry.index.count!==2400)
    throw Error('Unexpected gallery inserts');
  body.geometry=geometry(sill.casting);
  body.material=m.hull;
  body.name='Gallery scalloped sill';
  trim.geometry=geometry(sill.bevel);
  trim.material=m.light;
  return [body,trim];
}
