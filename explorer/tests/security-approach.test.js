import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {publicPads,traceCorners} from '../src/promenade-plan.js';
import {deskGaze,deskStop,passage,postRoute} from '../src/security-plan.js';
import {inRoom} from '../src/stage.js';
import {buildStages} from '../src/station.js';
import {visitorRadius,walker} from '../src/walk.js';
import {around,bodySurvey} from './column-survey.js';
import {surveyServiceDeck} from './service-survey.js';

const model=interior();
const toStage=model.root.matrixWorld.clone().invert();
const V=(x,y,z)=>new Vector3(x,y,z);

function local(root,limits){
  const g=new Group();
  g.matrixAutoUpdate=false;
  g.matrix.copy(toStage);
  g.add(around(root,limits.clone().applyMatrix4(model.root.matrixWorld)));
  g.updateMatrixWorld(true);
  return g;
}

function routeGrid(path){
  const cells=new Map();
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[dx,dz]=[path[i][0]-x,path[i][1]-z];
    const n=Math.ceil(Math.hypot(dx,dz)/.04);
    for(let j=0;j<=n;j++){
      const a=Math.round(10*(x+dx*j/n)),b=Math.round(10*(z+dz*j/n));
      cells.set(a+','+b,[b,a,a]);
    }
  }
  return [...cells.values()];
}

function segmentDistance([x,z],[u,v],[a,b]){
  const dx=a-u,dz=b-v;
  const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-u-t*dx,z-v-t*dz);
}

function crosses(a,b,c,d){
  const side=([x,z],[u,v],[m,n])=>(u-x)*(n-z)-(v-z)*(m-x);
  return side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0;
}

function separation(a,b){
  if(a.some(p=>inRoom(p,b))||b.some(p=>inRoom(p,a)))return 0;
  let gap=Infinity;
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    const p=a[i],q=a[(i+1)%a.length],u=b[j],v=b[(j+1)%b.length];
    if(crosses(p,q,u,v))return 0;
    gap=Math.min(gap,segmentDistance(p,u,v),segmentDistance(u,p,q));
  }
  return gap;
}

function cabinEnvelope(){
  const {body}=model.network.express;
  body.updateWorldMatrix(true,true);
  const inverse=body.matrixWorld.clone().invert(),box=new Box3();
  body.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    box.union(mesh.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld)));
  });
  return [[box.min.x,box.min.z],[box.max.x,box.min.z],[box.max.x,box.max.z],[box.min.x,box.max.z]]
    .map(([x,z])=>{
      const p=V(x,0,z).applyMatrix4(body.matrixWorld).applyMatrix4(toStage);
      return [p.x,p.z];
    });
}

test('the security structure clears the closed Ring car and the scanned transporter',t=>{
  const cabinGap=separation(passage,cabinEnvelope());
  const pad=publicPads[0];
  const padGroup=model.root.getObjectByName(pad.name);
  assert.ok(padGroup,'Missing fitted transporter geometry');
  assert.deepEqual(padGroup.position.toArray(),[pad.x,0,pad.z]);
  assert.equal(padGroup.rotation.y,pad.angle);
  const padGap=Math.min(separation(passage,pad.boundary),separation(passage,traceCorners));
  // Allow a 12 cm lining on each side of the traced edges.
  assert.ok(cabinGap>=.24,'Ring car clearance: '+cabinGap);
  assert.ok(padGap>=.24,'Transporter clearance: '+padGap);
  t.diagnostic('Plan margins: Ring car '+cabinGap.toFixed(3)+' m, transporter '+padGap.toFixed(3)+' m');
});

test('the real walker can pass the desk, enter holding and return at street level',()=>{
  const w=walker(model);
  w.jump(9);
  const labels=new Set([w.place]),keys=new Set();
  const y=w.camera.position.y;
  const follow=path=>{
    for(const p of path){
      let d=Infinity;
      for(let i=0;i<520&&d>.006;i++){
        w.update(keys,1/60,p);
        d=Math.hypot(w.point[0]-p[0],w.point[1]-p[1]);
        labels.add(w.place);
        assert.equal(w.floor,0);
        assert.ok(Math.abs(w.camera.position.y-y)<1e-6);
      }
      assert.ok(d<.009,'Blocked at '+w.point+' towards '+p);
    }
  };
  follow(postRoute);
  assert.equal(w.place,'Holding area');
  follow(postRoute.toReversed());
  assert.equal(w.place,'Security office');
  assert.deepEqual([...labels],['Security office','Security corridor','Control desk','Holding area']);
});

test('the route has actual floor, standing clearance and a sightline to the desk inside the shell',t=>{
  for(const door of model.roomDoors)door.move(Number((door.level??0)===0));
  const {value}=buildStages().next();
  assert.equal(value.name,'Core');
  let shellMargin=Infinity;
  for(const [x,z] of passage)for(const y of [.05,3.22]){
    const p=V(x,y,z).applyMatrix4(model.root.matrixWorld);
    const out=V(p.x,0,p.z).normalize();
    const ray=new Raycaster(p.clone().addScaledVector(out,30),out.negate(),0,30);
    const [wall]=ray.intersectObject(value.root);
    assert.ok(wall&&wall.distance<29.80,'Security enclosure at the exterior shell: '+[x,y,z]);
    shellMargin=Math.min(shellMargin,30-wall.distance);
  }
  const limits=new Box3(V(12,-.18,-5),V(28,3.5,6));
  const inside=local(model.root,limits),outside=local(value.root,limits);
  const spans=routeGrid(postRoute.slice(2));
  const survey=surveyServiceDeck({spans:()=>spans},0,3.5,inside,outside);
  assert.equal(survey.checked,spans.length);
  const {missingBed,missingRoof,low,vertical}=survey;
  assert.equal(missingBed+missingRoof+low+vertical.length,0,JSON.stringify(survey));
  const hits=bodySurvey(spans,0,visitorRadius,[inside,outside]);
  assert.deepEqual(hits,[]);
  t.diagnostic(survey.checked+' standing samples, exterior radial margin '+shellMargin.toFixed(3)+' m');
  const [x,z]=postRoute[deskStop],origin=V(x,1.64,z),gaze=V(deskGaze[0],1.12,deskGaze[1]);
  const ray=new Raycaster(origin,gaze.sub(origin).normalize(),0,3);
  const [hit]=ray.intersectObject(inside);
  assert.match(hit?.object.name??'',/Security perimeter and control desk/);
  assert.ok(hit.point.x>22.85&&hit.point.x<23.75&&Math.abs(hit.point.z-.42)<.85,'Desk hidden by a partition');
});
