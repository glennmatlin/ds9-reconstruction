import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {interior} from '../src/interior.js';
import {materials} from '../src/station.js';
import {apronY,grilleStart,grilleEnd,pocket} from '../src/reactor-shell.js';
import {rise} from '../src/reactor-shoulder-transport.js';

const raw=buildCore(materials());
const preview=buildCore(materials(),{preview:true});
const model=interior();
model.root.updateMatrixWorld(true);

test('the stepped shoulder encloses the whole lower Core including the water gallery and lifts',t=>{
  for(const core of [raw,preview]){
    const profiles=['Angular lower shoulder and neck','Fusion reactor saucer and dish']
      .map(name=>core.getObjectByName(name).geometry.parameters);
    profiles[0]={...profiles[0],points:profiles[0].points.map(p=>new Vector3(p.x,p.y+(p.y>=-75.7&&p.y<=-52.8?rise(p.x)[0]:0),0))};
    const point=new Vector3(),cache=new Map();
    function envelope(y){
      if(cache.has(y))return cache.get(y);
      let maximum=0;
      for(const {points,segments} of profiles){
        const facet=Math.cos(Math.PI/segments);
        for(let j=1;j<points.length;j++){
          const a=points[j-1],b=points[j];
          if(y<Math.min(a.y,b.y)||y>Math.max(a.y,b.y))continue;
          const r=a.y===b.y?Math.max(a.x,b.x):a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y);
          maximum=Math.max(maximum,r*facet);
        }
      }
      cache.set(y,maximum);
      return maximum;
    }
    const facet=Math.cos(Math.PI/profiles[1].segments);
    let minimum=Infinity,checked=0,limiting,clearance=Infinity,behind=0;
    model.root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const points=mesh.geometry.attributes.position;
      for(let i=0;i<points.count;i++){
        point.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld);
        if(point.y>-13||point.y< -166)continue;
        const r=Math.hypot(point.x,point.z);
        if(r>153)continue;
        const margin=envelope(point.y)-r;
        // The radial envelope does not catch a deck protruding through
        // the sloped underside between the two vertical grille reveals.
        if(point.y< -118&&r>=grilleStart*facet&&r<=grilleEnd){
          clearance=Math.min(clearance,point.y-apronY(r/facet)-pocket);
          behind++;
        }
        checked++;
        if(margin<minimum){minimum=margin;limiting=mesh.name;}
      }
    });
    assert.ok(checked>4000000);
    assert.ok(behind>10000&&clearance>.60,'Grille clearance '+clearance+' at '+behind+' vertices');
    t.diagnostic(behind+' vertices inside the grilles, minimum gap '+clearance.toFixed(3)+' m');
    assert.ok(minimum>.60,limiting+' '+minimum);
    t.diagnostic(profiles[0].segments+' stations, '+checked+' lower vertices, minimum radial margin '+minimum.toFixed(3)+' m at '+limiting);
  }
});
