import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {solids,plateRise,rampHalf,skirtAt,stationCoreOBJ} from '../src/station-core.mjs';
import {arch,buttress,cone,cover,drum,joint,neck,plating,port,ramp,shoulder,skirt,wall} from '../src/station-core-sections.mjs';

const named = prefix => solids.filter(s => s.name.startsWith(prefix));

test('the exported core matches the section tables and part counts', () => {
  assert.equal(readFileSync(new URL('../models/station-core.obj',import.meta.url),'utf8'),stationCoreOBJ());
  assert.deepEqual(['shoulder','drum','neck','buttress','ramp','plate','ledge','socket','cover','cone','joint_wall','joint_roof','arch','eye'].map(p => named(p).length),
    [1,1,1,10,6*(3+ramp.slats),30,24,30,30,1,60,joint.roof,50,50]);
  assert.equal(new Set(solids.map(s => s.name)).size,solids.length);
});

test('every core solid closes, faces outwards and has no collapsed triangles', () => {
  for (const {name,vertices,triangles} of solids) {
    const edges = new Set();
    let volume = 0;
    for (const t of triangles) {
      const [a,b,c] = t.map(i => vertices[i]);
      const normal = a.map((v,i) => {
        const j=(i+1)%3, k=(i+2)%3;
        return (b[j]-a[j])*(c[k]-a[k])-(b[k]-a[k])*(c[j]-a[j]);
      });
      assert(Math.hypot(...normal)>1e-9,name);
      volume += a.reduce((sum,v,i) => sum+v*normal[i],0)/6;
      t.forEach((v,i) => edges.add(v+','+t[(i+1)%3]));
    }
    assert(volume>0,name+' is inside out');
    assert.equal(edges.size,triangles.length*3,name);
    for (const edge of edges) assert(edges.has(edge.split(',').reverse().join(',')),name);
  }
});

test('the parts are seated on the surfaces that carry them', () => {
  const lowest = section => Math.min(...section.map(p => p[1]));
  assert(lowest(drum) < skirt.at(-1)[1]);
  assert(lowest(buttress) < skirtAt(buttress[0][0]).z);
  assert(buttress.some(([r,z]) => r < wall[1][0] && z < wall[1][1]));
  assert(shoulder[0][1] < 50);
  // The neck and its cone stand in the well floor with no gap around them.
  const floor = drum[13], rim = drum[12];
  assert(lowest(cone) < floor[1] && cone[0][0] < floor[0] && cone[1][0] > neck[0][0]);
  assert(rim[1]-floor[1] > 8,'the roof is open');
  assert(arch.base+arch.tall < drum[1][1] && arch.base > drum[0][1]);
  const hole = Math.min(...drum.map(([r]) => r));
  assert(hole < neck[0][0] && lowest(neck) < drum.find(([r]) => r === hole)[1]);
  const reach = cover.radius*Math.sin(cover.pitch*Math.PI/180)-cover.socket;
  assert(reach > rampHalf(cover.radius),'covers clear the ramps');
  assert(plateRise(plating.from) < ramp.rail && Math.abs(plateRise(plating.to)) < 1e-9);
  assert.throws(() => skirtAt(200),RangeError);
});

test('fifty blind recesses open through the drum wall without breaking it', () => {
  const [{vertices}] = named('drum');
  const plain = 180*drum.length, each = 2*port.steps+1;
  assert.equal(vertices.length,plain+50*each);
  for (let i = 0; i < 50; i++) {
    const [r,z] = (([x,y,z]) => [Math.hypot(x,y),z])(vertices[plain+(i+1)*each-1]);
    const [[r0,z0],[r1,z1]] = wall;
    assert(Math.abs(r0+(z-z0)*(r1-r0)/(z1-z0)-r-port.depth) < 1e-9);
  }
});
