// Verify the same replacements used by the bundled application on a real fitted blade.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {stationFinish} from '../station-finish.mjs';

const data=JSON.parse(await readFile(process.argv[2],'utf8'));
assert.throws(()=>stationFinish({...data,valley:.2}));
assert.throws(()=>stationFinish({...data,receiver:'invalid'}));
const {outputFiles}=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import {buildPylons} from './src/pylons.js';
    import {materials} from './src/station.js';
    import {receiver118PNG} from './src/primary-receiver118-map-data.js';
    import {Vector3,Raycaster} from 'three';
    export function inspect(){
      const model=buildPylons(materials(),{pocketDetail:'preview',fitRootCladding:true});
      model.updateMatrixWorld(true);
      const blade=model.getObjectByName('Upper docking pylon 1');
      const pressure=blade.getObjectByName('Tapered curved hull');
      const ray=new Raycaster(),inward=new Vector3(-1,0,0),values=[];
      for(const mesh of blade.children.filter(item=>item.name==='Paired pylon rack')){
        const position=mesh.geometry.attributes.position;
        for(let i=0;i<position.count;i++){
          const point=new Vector3().fromBufferAttribute(position,i),phase=(point.y-46.5)/1.66;
          ray.set(new Vector3(740,point.y,point.z),inward);
          const hit=ray.intersectObject(pressure,false)[0];
          values.push([Math.abs(phase-Math.round(phase))>.002,point.x-hit.point.x]);
        }
      }
      return {values,receiver118PNG};
    }
  `},platform:'browser',format:'esm',bundle:true,write:false,plugins:[stationFinish(data)]
});
const probe=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const {values,receiver118PNG}=probe.inspect();
assert.equal(receiver118PNG,data.receiver);
assert(values.length>0 && values.some(([crest])=>crest) && values.some(([crest])=>!crest));
for(const [crest,delta] of values)assert(Math.abs(delta-(crest?data.crest:data.valley))<.0001);
console.log(values.length,'fitted rack vertices and the receiver field match the station export');
