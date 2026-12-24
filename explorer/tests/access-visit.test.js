import assert from 'node:assert/strict';
import test from 'node:test';
import {walker,stops} from '../src/walk.js';
import {interior} from '../src/interior.js';
import {floorGrid} from '../src/map.js';
import {guidedWalk} from '../src/tour.js';
import {accessStarts} from '../src/access-visit.js';
import {bypassLevel,bypassLength,bypassRoute} from '../src/column-bypass-plan.js';
import {opsAccessLength,opsAccessRoute} from '../src/ops-access-plan.js';
import {crawlDepth,crawlEye,crawlHeight,walkRate} from '../src/crawl.js';

const geo=interior(),w=walker(geo);
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const near=(a,b,e=.002)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);

test('each new destination is on a connected floor with the right standing or crouched eye',()=>{
  const plans=new Map();
  for(const [i,stop] of accessStarts.entries()){
    const {level,point}=stop;
    if(!plans.has(level))plans.set(level,floorGrid(level,geo.walls[level]));
    const grid=plans.get(level);
    assert.equal(grid.leak,false,stop.name);
    assert.equal(grid.cells[grid.index(point)],2,stop.name);
    w.jump(stops.indexOf(stop));
    assert.equal(w.floor,level,stop.name);
    near(w.camera.position.y,[-60.46,-60.46,-61.16,107.84,107.14,107.14,47.74,51.14][i]);
    near(w.eyeHeight,[2,4,5].includes(i)?.94:1.64);
  }
});

test('posture stays local to each floor and stays down until the body clears the lintel',()=>{
  for(const [level,p] of [[3,opsAccessRoute[3]],[bypassLevel,bypassRoute[3]]]){
    assert.ok(crawlDepth(level,p)>0);
    near(crawlHeight(level,p),1.22);
    near(crawlEye(level,p),.94);
    near(walkRate(level,p,false),.84);
    near(walkRate(level,p,true),1.20);
    for(const l of [level-1,level+1,0]){
      near(crawlHeight(l,p),2.05);near(crawlEye(l,p),1.64);near(walkRate(l,p,true),3.45);
    }
  }
  const [x,z]=bypassRoute[2];
  let prev=1.64;
  for(let i=-181;i<=14;i++){
    const point=[x,z+i/100],h=crawlEye(bypassLevel,point);
    if(i>=-32)near(h,.94);
    assert.ok(prev>=h&&prev-h<.008);prev=h;
  }
});

test('both tours slow through the real hatches and return upright across frame intervals',t=>{
  for(const [name,level,min,finish,places] of [
    ['bypass',bypassLevel,bypassLength,bypassRoute.at(-1),['Lower Core 24','Maintenance bypass','L24 · Air chemistry']],
    ['access',3,opsAccessLength,opsAccessRoute.at(-1),['Ops','Ops access tunnel','Ops']],
  ])for(const dt of [1/90,.075]){
    const tour=guidedWalk(w,name);
    const path=[];
    let prev=w.point,eye=w.eyeHeight,total=0,low=0,seconds=0,paused=false;
    for(;seconds<55&&!tour.done&&!tour.error;seconds+=dt){
      tour.tick(dt);
      const d=distance(prev,w.point);
      assert.ok(d<=walkRate(level,prev,false)*dt+.0001,level+' discontinuity');
      assert.ok(Math.abs(w.eyeHeight-eye)<1.24*dt);
      assert.equal(w.floor,level);
      if(w.place!==path.at(-1))path.push(w.place);
      if(crawlDepth(level,w.point)>=0){
        near(w.eyeHeight,.94);low+=d;
        if(!paused&&low>1.05){
          const before=w.camera.position.clone();
          w.leave();w.resume();w.update(new Set(),dt);
          assert.ok(w.camera.position.distanceTo(before)<1e-7);paused=true;
        }
      }
      total+=d;prev=w.point;eye=w.eyeHeight;
    }
    assert.equal(tour.error,'');
    assert.ok(tour.done&&paused);
    assert.deepEqual(path,places);
    near(low,min,.17);near(w.eyeHeight,1.64);
    near(distance(w.point,finish),0,.015);
    near(w.bodyHeight,2.05);
    t.diagnostic(name+' '+total.toFixed(2)+' m, '+low.toFixed(2)+' m inside, '+seconds.toFixed(2)+' s');
  }
});
