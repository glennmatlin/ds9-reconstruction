import {Uint8BufferAttribute} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {elevation} from './elevations.js';

export const shoulderPaintName = 'Operations shoulder / painted castings';
// Lower courses start at 124.08 m (including a bounded chord in the preview).
// Pressure-wall seam returns stop at 123.671 m. Keep the existing two colors.
export const shoulderWashBoundary = 123.82;

const surfaces = new Set([
  'Cast shoulder panel', 'Outer shoulder course', 'Lower shoulder course',
  'Dressed shoulder panel edge', 'Pressure wall seam return',
]);

// A fixed gradient noise in object-local metres. The two finer octaves follow
// the Blender finish's detail and roughness, with a smooth distant fade.
const field = `
uint shoulderHash(ivec3 p) {
  uint h = uint(p.x) * 0x9e3779b9u ^ uint(p.y) * 0x85ebca6bu ^ uint(p.z) * 0xc2b2ae35u;
  h ^= h >> 16u;
  h *= 0x7feb352du;
  h ^= h >> 15u;
  h *= 0x846ca68bu;
  return h ^ (h >> 16u);
}
float shoulderGradient(ivec3 cell, vec3 offset) {
  uint h = shoulderHash(cell) & 15u;
  float u = h < 8u ? offset.x : offset.y;
  float v = h < 4u ? offset.y : (h == 12u || h == 14u ? offset.x : offset.z);
  return ((h & 1u) == 0u ? u : -u) + ((h & 2u) == 0u ? v : -v);
}
float shoulderNoise(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  vec3 t = f*f*f*(f*(f*6.0-15.0)+10.0);
  float a = mix(shoulderGradient(i, f),
    shoulderGradient(i+ivec3(1,0,0), f-vec3(1,0,0)), t.x);
  float b = mix(shoulderGradient(i+ivec3(0,1,0),f-vec3(0,1,0)),
    shoulderGradient(i+ivec3(1,1,0),f-vec3(1,1,0)), t.x);
  float c = mix(shoulderGradient(i+ivec3(0,0,1),f-vec3(0,0,1)),
    shoulderGradient(i+ivec3(1,0,1),f-vec3(1,0,1)), t.x);
  float d = mix(shoulderGradient(i+ivec3(0,1,1),f-vec3(0,1,1)),
    shoulderGradient(i+ivec3(1,1,1),f-vec3(1,1,1)), t.x);
  return mix(mix(a,b,t.y),mix(c,d,t.y),t.z);
}
float shoulderFac(vec3 p) {
  vec3 q = 0.28*p;
  float pixel = max(length(dFdx(q)),length(dFdy(q)));
  float n = 0.0, amplitude = 1.0, frequency = 1.0;
  for(int octave=0; octave<3; ++octave) {
    float retained = 1.0-smoothstep(0.25,0.80,pixel*frequency);
    n += amplitude*retained*shoulderNoise(q*frequency);
    amplitude *= 0.58;
    frequency *= 2.0;
  }
  return clamp(0.5+0.5*n/(1.0+0.58+0.58*0.58),0.0,1.0);
}
`;

function paintedMaterial(palette, masked) {
  const {hull,light} = palette;
  if(hull.metalness !== light.metalness || hull.roughness !== light.roughness ||
    hull.side !== light.side) throw Error('Shoulder alloys no longer share browser shading properties');
  const finish = palette.shoulderFinish ?? hull.clone();
  finish.name = shoulderPaintName;
  const lowerColor = light.color.clone();
  const amount = {value:1};
  finish.userData.shoulderPaintAmount = amount;
  finish.onBeforeCompile = shader => {
    shader.uniforms.shoulderLowerColor = {value:lowerColor};
    shader.uniforms.shoulderPaintAmount = amount;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 shoulderPoint;
        ${masked ? 'attribute float shoulderTag; flat varying float shoulderPaintTag;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        shoulderPoint = vec3(position.x, -position.z, position.y + ${elevation.core.toFixed(6)});
        ${masked ? 'shoulderPaintTag = shoulderTag;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 shoulderPoint;
        ${masked ? 'flat varying float shoulderPaintTag;' : ''}
        uniform vec3 shoulderLowerColor;
        uniform float shoulderPaintAmount;
        ${field}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${masked ? 'if (shoulderPaintTag > 0.5) {' : ''}
        float fac = shoulderFac(shoulderPoint);
        float radius = length(shoulderPoint.xy);
        float lower = step(${shoulderWashBoundary.toFixed(6)},radius);
        float paint = mix(0.84,1.16,clamp((fac-0.25)/0.5,0.0,1.0));
        float distanceToToe = abs(radius+1.5*fac-0.75-137.6);
        float wash = mix(0.80,1.0,smoothstep(0.0,2.2,distanceToToe));
        diffuseColor.rgb = mix(diffuseColor.rgb,shoulderLowerColor,lower)
          * mix(1.0, paint*mix(1.0,wash,lower), shoulderPaintAmount);
        ${masked ? '}' : ''}`);
  };
  finish.customProgramCacheKey = () => masked ? 'Operations shoulder masked paint v1' : 'Operations shoulder paint v1';
  return finish;
}

// Called before flattening, while original panel/edge names and material
// identity are available. Compact castings are merged back after cutters.
export function finishOperationsShoulder(root, palette, masked = false) {
  const finish = paintedMaterial(palette, masked);
  let count = 0;
  root.traverse(mesh => {
    if(!mesh.isMesh || !surfaces.has(mesh.name)) return;
    if(mesh.material !== palette.hull && mesh.material !== palette.light) {
      throw Error('Unexpected shoulder casting material on '+mesh.name);
    }
    mesh.material = finish;
    count++;
  });
  if(count === 0) throw Error('Missing Operations shoulder castings');
  return finish;
}

// The ordinary hull batch and the painted shoulder have the same physical
// transform and shadow behavior. Join after cutting, preserving both index
// streams and the stock hull name. Only this material sees the paint mask.
export function mergeOperationsShoulder(promenade, palette) {
  const hull = promenade.children.find(obj => obj.isMesh && obj.material === palette.hull);
  const paint = promenade.children.find(obj => obj.isMesh && obj.material.name === shoulderPaintName);
  if(!hull || !paint) throw Error('Missing shoulder or hull batch');
  hull.updateMatrix();
  paint.updateMatrix();
  if(!hull.matrix.equals(paint.matrix) || hull.castShadow !== paint.castShadow ||
    hull.receiveShadow !== paint.receiveShadow) throw Error('Incompatible shoulder and hull batches');
  const tagged = (mesh, painted) => {
    const geometry = mesh.geometry.clone();
    geometry.setAttribute('shoulderTag', new Uint8BufferAttribute(
      new Uint8Array(geometry.attributes.position.count).fill(painted ? 255 : 0), 1, true));
    return geometry;
  };
  const parts = [tagged(hull, false), tagged(paint, true)];
  const geometry = mergeGeometries(parts);
  for(const part of parts) part.dispose();
  if(!geometry) throw Error('Incompatible shoulder geometry');
  hull.geometry.dispose();
  paint.geometry.dispose();
  geometry.computeBoundingSphere();
  hull.geometry = geometry;
  hull.material = paint.material;
  hull.material.name = palette.hull.name;
  promenade.remove(paint);
}
