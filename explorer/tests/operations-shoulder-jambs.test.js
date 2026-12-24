import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Raycaster,Vector3} from 'three';
import {buildOperationsShoulder,buildOperationsShoulderPreview} from '../src/operations-shoulder.js';
import {materials} from '../src/station.js';
import {frame} from '../src/transport.js';
import {cy,promenadePanes,rx,ry,windowAssembly} from '../src/window-frames.js';

for (const [label,build] of [
  ['Native',buildOperationsShoulder],
  ['Optimized',buildOperationsShoulderPreview],
]) {
  test(label+' Operations relief leaves the entire Promenade bezel visible', t=>{
    const shoulder=new Group();
    build(shoulder,materials());
    const windows=windowAssembly();
    shoulder.updateMatrixWorld(true);
    windows.updateMatrixWorld(true);
    const parts=[shoulder,windows];
    const ray=new Raycaster();
    ray.far=11;
    const failures=[];
    let checked=0;
    for (const {angle,cx,sector,slot} of promenadePanes) {
      const c=Math.cos(angle),s=Math.sin(angle);
      // Trace the inner lip, midline and outer return, including the cardinal probes.
      for (const band of [.11,.23,.34]) for (let i=0;i<72;i++) {
        const phi=i*2*Math.PI/72;
        const x=cx+(rx+band)*Math.cos(phi);
        const y=frame.deck+cy+(ry+band)*Math.sin(phi);
        ray.set(new Vector3(c*x+s*127,y,c*127-s*x),new Vector3(-s,0,-c));
        const hits=ray.intersectObjects(parts,true);
        if (hits[0]?.object.name!=='Beveled Promenade window shoulders') {
          failures.push({
            sector:sector+1,pane:slot+1,band,bezelAngle:i*5,
            blocking:hits[0]?.object.name??'No surface',
          });
        }
        checked++;
      }
    }
    assert.equal(checked,10800);
    assert.deepEqual(failures,[]);
    t.diagnostic(checked+' exterior bezel rays, including all 200 cardinal probes');
  });
}
