import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildStages} from '../src/station.js';
import {frame} from '../src/transport.js';
import {cy,promenadePanes,rx,ry} from '../src/window-frames.js';

test('ten five-pane Promenade bays share real jambs and connect the filmed hall and six radial galleries', () => {
  assert.equal(promenadePanes.length,50);
  assert.deepEqual(promenadePanes.filter(pane => pane.live).map(({ sector,slot }) => [sector,slot]),
    [...Array.from({length:50},(_,i)=>[Math.floor(i/5),i%5])].filter(([sector,slot])=>
      [0,2,4,5,7,8].includes(sector)||([1,6].includes(sector)?slot>=1&&slot<=3:slot===2)));
  const { root } = buildStages().next().value;
  const core = root.getObjectByName('Promenade and upper core');
  core.updateWorldMatrix(true,true);
  const ray = new Raycaster();
  const probes = [[0,0],[-.61,-.61],[-.61,.61],[.61,-.61],[.61,.61]];
  for (const pane of promenadePanes) {
    const { angle,cx,sector,slot,live } = pane;
    const c = Math.cos(angle), s = Math.sin(angle);
    const label = 'sector '+(sector+1)+' pane '+(slot+1);
    function across(u,v,inward) {
      const radius = inward ? 127 : 116;
      const x = cx+u;
      ray.set(new Vector3(c*x+s*radius,frame.deck+cy+v,c*radius-s*x),new Vector3(s,0,c).multiplyScalar(inward?-1:1));
      ray.far = 11;
      return ray.intersectObject(core,true);
    }
    const name = live ? 'Gallery windows' : 'Shaded Promenade windows';
    for (const [u,v] of probes) for (const inward of [true,false]) {
      const hits = across(u*rx,v*ry,inward);
      assert.ok(hits.length && hits.every(hit => hit.object.name === name),
        label+' '+[u,v,inward]+' hits '+hits.map(hit => hit.object.name).join(', '));
    }
    for (const side of [-1,1]) {
      const sideBezel = across(side*(rx+.23),0,true)[0];
      const verticalBezel = across(0,side*(ry+.23),true)[0];
      for (const hit of [sideBezel,verticalBezel]) {
        assert.equal(hit?.object.name,'Beveled Promenade window shoulders',label+' exterior jamb');
      }
    }
  }
});
