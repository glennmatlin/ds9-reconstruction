import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { channelPNG } from '../src/stock_habitat.mjs';
import { exteriorPlateMap } from '../../../explorer/src/exterior-plate-map.js';

function pixels(png) {
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const chunks = [];
  for (let offset = 8; offset < png.length;) {
    const size = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') chunks.push(png.subarray(offset + 8, offset + 8 + size));
    offset += size + 12;
  }
  return inflateSync(Buffer.concat(chunks));
}

test('the original Habitat stock has the same RGB bytes as its procedural browser source', () => {
  const stock = readFileSync(new URL('../src/exterior-habitat-plates.png', import.meta.url));
  const generated = channelPNG(exteriorPlateMap());
  assert.deepEqual(generated.subarray(8, 33), stock.subarray(8, 33));
  assert.deepEqual(pixels(generated), pixels(stock));
});
