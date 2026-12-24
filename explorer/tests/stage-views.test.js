import {strict as assert} from 'node:assert';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {stops,walker,resolve} from '../src/walk.js';
import {stageViews} from '../src/stage-views.js';

test('each new Stage 17 view sits on a reachable floor and looks at the intended room',()=>{
  const geo=interior(),w=walker(geo);
  w.resize(1360,810);
  const places=['Promenade','Quark’s','Quark’s','Quark’s balcony','Upper gallery','Promenade'];
  for(const [i,view] of stageViews.entries()){
    const index=stops.indexOf(view);
    assert.ok(index>=0);
    w.jump(index);
    assert.equal(w.place,places[i]);
    const seat=w.camera.position,dir=w.camera.getWorldDirection(new Vector3());
    const got=resolve(view.point,[0,0],geo.walls[view.level]);
    assert.ok(Math.hypot(...got.map((v,j)=>v-view.point[j]))<.001,view.name);
    assert.ok(Math.abs(seat.y-[47.74,51.14,51.34][view.level])<.001);
    const support=new Raycaster(seat,new Vector3(0,-1,0),0,2).intersectObject(geo.root,true)[0];
    assert.ok(support&&Math.abs(support.distance-1.64)<.035,view.name+' has no floor at the eye offset');
    const ray=new Raycaster(seat,dir,0,21).intersectObject(geo.root,true)[0];
    assert.ok(ray&&ray.distance>1.5,view.name+' obstructed');
    assert.equal(ray.object.parent.name,i<1||i>3?'Promenade architecture':'Quark’s bar');
  }
});
