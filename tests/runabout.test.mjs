import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shells,runaboutOBJ} from '../src/runabout.mjs';
import {loft} from '../src/loft.mjs';

test('the four exported shells match the section tables and reflect across X', () => {
  assert.equal(readFileSync(new URL('../models/runabout-sections.obj',import.meta.url),'utf8'),runaboutOBJ());
  assert.deepEqual(shells.map(p => p.triangles.length),[320,220,320,220]);
  for (const i of [0,1]) {
    assert.deepEqual(shells[i].vertices.map(([x,y,z]) => [-x,y,z]),shells[i+2].vertices);
  }
  assert.throws(() => loft('invalid', [[],[]]), RangeError);
});

test('every shell closes, faces outwards and has no collapsed triangles', () => {
  for (const {vertices,triangles} of shells) {
    const edges = new Set();
    let volume = 0;
    for (const t of triangles) {
      const [a,b,c] = t.map(i => vertices[i]);
      const normal = a.map((v,i) => {
        const j=(i+1)%3, k=(i+2)%3;
        return (b[j]-a[j])*(c[k]-a[k])-(b[k]-a[k])*(c[j]-a[j]);
      });
      assert(Math.hypot(...normal)>1e-9);
      volume += a.reduce((sum,v,i) => sum+v*normal[i],0)/6;
      t.forEach((v,i) => edges.add(v+','+t[(i+1)%3]));
    }
    assert(volume>0);
    assert.equal(edges.size,triangles.length*3);
    for (const edge of edges) assert(edges.has(edge.split(',').reverse().join(',')));
  }
});
