import * as T from 'three';
import {plainBatchMaterial} from './parts.js';
import {finishCoverPatina} from './pylon-cover-patina.js';
import pattern from '../blender/src/s1-pylon-lids.json' with {type:'json'};

const lateralLimit = 64;
const heightLimit = 104;
const resolution = 2048;
const width = .24;

// A metric sheet holds all four patterns. Its signed axes follow the pylon
// axis after the underside is rolled over, with positive lateral at port.
function coordinates(port, upper, [lateral, height]) {
  return [port ? lateral : -lateral, upper ? height : -height];
}

function paintSegment(data, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const lengthSq = dx * dx + dy * dy;
  const scaleX = resolution / (2 * lateralLimit);
  const scaleY = resolution / (2 * heightLimit);
  const softness = 1 / scaleY;
  const margin = (width + softness) / 2;
  const lowX = Math.max(0, Math.floor((Math.min(a[0], b[0]) + lateralLimit - margin) * scaleX));
  const highX = Math.min(resolution - 1, Math.ceil((Math.max(a[0], b[0]) + lateralLimit + margin) * scaleX));
  const lowY = Math.max(0, Math.floor((Math.min(a[1], b[1]) + heightLimit - margin) * scaleY));
  const highY = Math.min(resolution - 1, Math.ceil((Math.max(a[1], b[1]) + heightLimit + margin) * scaleY));
  for (let j = lowY; j <= highY; j++) {
    const y = (j + .5) / scaleY - heightLimit - a[1];
    for (let i = lowX; i <= highX; i++) {
      const x = (i + .5) / scaleX - lateralLimit - a[0];
      const t = T.MathUtils.clamp((x * dx + y * dy) / lengthSq, 0, 1);
      const distance = Math.hypot(x - t * dx, y - t * dy);
      const coverage = T.MathUtils.clamp((margin - distance) / softness, 0, 1);
      const tone = Math.round(255 * (1 - .94 * coverage));
      const row = 4 * (j * resolution + i);
      const value = Math.min(data[row], tone);
      data[row] = data[row + 1] = data[row + 2] = value;
    }
  }
}

function linerTexture() {
  const data = new Uint8Array(4 * resolution * resolution).fill(255);
  for (const [key, panels] of Object.entries(pattern)) {
    const port = key.endsWith('Port'), upper = key.startsWith('upper');
    for (const {border, joints} of panels) {
      for (const path of [[...border, border[0]], ...joints]) {
        const points = path.map(point => coordinates(port, upper, point));
        for (let k = 1; k < points.length; k++) paintSegment(data, points[k - 1], points[k]);
      }
    }
  }
  const texture = new T.DataTexture(data, resolution, resolution);
  texture.name = 'Four engraved pylon cover patterns';
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function finishHalf(half, upper, palette, finish) {
  const sign = upper ? 1 : -1;
  for (const mesh of half.children) {
    if (mesh.name !== 'Stepped pylon root plates' ||
        ![palette.light, palette.hull].includes(mesh.material)) continue;
    const geometry = mesh.geometry.clone();
    const sourceColor = mesh.material.color;
    const position = geometry.attributes.position;
    const uv = [], color = [];
    for (let i = 0; i < position.count; i++) {
      // The underside clone later rotates about X, reversing both axes.
      uv.push(.5 + sign * position.getZ(i) / (2 * lateralLimit),
        .5 + sign * position.getY(i) / (2 * heightLimit));
      color.push(sourceColor.r, sourceColor.g, sourceColor.b);
    }
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    mesh.geometry = geometry;
    mesh.material = finish;
  }
}

// The browser uses the measured linework as a finish on the existing front
// and bevel. The covered pressure geometry and editable film export stay intact.
export function finishPylonCovers(upper, lower, palette, upperPigment=false) {
  const finish = palette.light.clone();
  finish.name = 'Pylon / engraved access covers';
  finish.color.setRGB(1, 1, 1);
  finish.vertexColors = true;
  finish.map = linerTexture();
  finishCoverPatina(finish,upperPigment);
  finish.userData.batchAttributes = ['uv', 'color'];
  // The existing pale surfaces share the finish's metalness and roughness.
  // Keep their original color and sample the unmarked middle of the sheet.
  finish[plainBatchMaterial] = palette.light;
  finishHalf(upper, true, palette, finish);
  finishHalf(lower, false, palette, finish);
}
