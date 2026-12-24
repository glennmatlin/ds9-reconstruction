import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {bladeLines} from '../src/blade-guides.js';
import {bladeLocal,bladePoint,bladeStacks} from '../src/blade-plan.js';
import {gondolaFootprint,gondolaFront,gondolaPlan,gondolaRear} from '../src/gondola-plan.js';
import {buildGondola} from '../src/gondola.js';
import {finishes} from '../src/interior-finishes.js';
import {oreLines,oreRim} from '../src/ore-line-plan.js';
import {lines} from '../src/pylon-layout.js';
import {buildPylons} from '../src/pylons.js';
import {deck} from '../src/ring-layout.js';
import {materials} from '../src/station.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const m=finishes(),pylons=buildPylons(materials());
const assemblies=bladeStacks.map(({tip,decks})=>{
  const area=decks.find(({n})=>n===41),floor=new Group(),walls=wallList();
  floor.position.y=area.y;
  const room=buildGondola(floor,m,walls.add,area);
  assert.equal(buildGondola(floor,m,walls.add,decks.at(-2)),undefined);
  floor.updateMatrixWorld(true);
  const hull=pylons.getObjectByName((tip.sign>0?'Upper':'Lower')+' docking pylon '+tip.number);
  assert.ok(hull);
  hull.updateWorldMatrix(true,true);
  const basis=room.matrixWorld.clone();
  return {area,room,hull,basis,walls:walls.walls,plan:gondolaPlan(area)};
});

const ray=new Raycaster();
const V=(...p)=>new Vector3(...p);
const world=(a,x,t)=>bladePoint(a,gondolaFront+x,t);
const near=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' expected '+b);
function shoot(roots,p,y,distance,direction){
  ray.set(V(p[0],y,p[1]),direction);
  ray.near=.00001;
  ray.far=distance;
  return ray.intersectObjects(roots);
}

function trimPath(area,point){
  const [u,t]=bladeLocal(area,point);
  return [u-gondolaFront,t];
}

test('all six upright gondolas have an uninterrupted floor and clear route through the rear door and the arch',t=>{
  let visited=0;
  for(const {area,room,hull,basis,walls,plan} of assemblies){
    const {y,id}=area,roots=[room,hull],scan=indexStructure(...roots);
    const local=plan.path.map(p=>trimPath(area,p));
    near(y,area.tip.sign>0?457.74:-460.46);
    near(local[0][0],19.50);
    near(local[0][1],-10.05);
    near(local[1][0],18);
    const lintel=shoot(roots,world(area,19.45,-10.05),y+.20,4,V(0,1,0))[0];
    const arch=shoot(roots,world(area,9.70,0),y+.20,4,V(0,1,0))[0];
    near(lintel?.point.y-y,2.80);
    near(arch?.point.y-y,3.03);
    for(const s of [-1,1]){
      const {angle}=area.tip.axis;
      const jamb=shoot(roots,world(area,19.45,-10.05),y+1.50,1.22,V(s*Math.sin(angle),0,s*Math.cos(angle)))[0];
      near(jamb?.distance,1.20);
    }
    for(const route of [local,local.toReversed()]){
      for(let i=1;i<route.length;i++){
        const [ax,az]=route[i-1],[bx,bz]=route[i];
        const count=Math.ceil(Math.hypot(bx-ax,bz-az)/.095);
        for(let j=1;j<=count;j++){
          const [x,z]=[ax+(bx-ax)*j/count,az+(bz-az)*j/count];
          const px=ax+(bx-ax)*(j-1)/count,pz=az+(bz-az)*(j-1)/count;
          const [u,v]=world(area,x,z),[a,b]=world(area,px,pz);
          const got=resolve([a,b],[u-a,v-b],walls);
          assert.ok(Math.hypot(got[0]-u,got[1]-v)<.001,id+' blocked near '+[x,z]);
          const r=visitorRadius;
          const body=clearanceBox(Math.min(x,px)-r,Math.max(x,px)+r,.008,2.05,
            Math.min(z,pz)-r,Math.max(z,pz)+r);
          assert.deepEqual(scan(basis,body,[],1),[],id+' standing clearance at '+[x,z]);
          const floor=shoot(roots,[u,v],y+.035,.075,V(0,-1,0))[0];
          const top=shoot(roots,[u,v],y+1.64,2.63,V(0,1,0))[0];
          assert.ok(floor&&Math.abs(floor.point.y-y)<.008,id+' missing floor at '+[x,z]);
          assert.ok(top&&top.point.y-y>=2.05&&top.point.y-y<=4.05,id+' roof at '+[x,z]);
          visited++;
        }
      }
    }
  }
  t.diagnostic(visited+' reversible route samples at ≤9.5 cm spacing');
});

test('the control viewpoint faces its real console and thirty-six useful rays per blade see through all three slots',()=>{
  for(const {area,plan,room,hull} of assemblies){
    const [entry,arch,control,view]=plan.views;
    for(const place of plan.views)assert.ok(plan.path.includes(place.point));
    const [a,b]=trimPath(area,entry.point);
    assert.ok(a>16&&b<-9.4);
    const [u,v]=trimPath(area,arch.point);
    assert.ok(u>11.5&&v<-2);
    const forward=({point:[x,z],target:[t,d],pitch})=>V(t-x,Math.hypot(t-x,d-z)*Math.tan(pitch),d-z).normalize();
    const screen=shoot([room],control.point,area.y+1.64,6,forward(control))[0];
    assert.match(screen?.object.parent.name??'',/Docking control station/,area.id+' console viewpoint');
    const direct=shoot([room,hull],view.point,area.y+1.64,30,forward(view));
    assert.equal(direct.length,1,area.id+' central sightline');
    assert.ok(direct[0].object.material.transparent);
    const angle=area.tip.axis.angle;
    const dir=V(-Math.cos(angle),0,Math.sin(angle));
    for(const c of [-4.90,0,4.90])for(const d of [-.36,0,.36])for(const dy of [-.26,-.13,0,.12]){
      const view=shoot([room,hull],world(area,1.54,c+d),area.y+1.64+dy,24,dir);
      assert.ok(view.length===1&&view[0].object.material.transparent,area.id+' obstructed slot at '+[c,d,dy]);
      assert.match(view[0].object.name,/viewport/i);
    }
  }
});

function edgeAt(x){
  return gondolaFootprint.flatMap(([a,b],i)=>{
    const [u,t]=gondolaFootprint[(i+1)%gondolaFootprint.length];
    if(a===u)return Math.abs(x-a)<.00001?[b,t]:[];
    return x>=Math.min(a,u)&&x<=Math.max(a,u)?[b+(t-b)*(x-a)/(u-a)]:[];
  });
}

test('the fitted office stays inside the real gondola shells and away from the two ore ducts and moving cars',t=>{
  let slices=0,carClear=Infinity,oreClear=Infinity;
  for(const {area,room,hull,basis} of assemblies){
    const {tip,id,y}=area;
    const check=indexStructure(hull);
    const slotJoins=[hull.getObjectByName('Gondola sight slots')];
    const ext=new Box3(),toLocal=new Matrix4().copy(basis).invert();
    room.traverse(o=>{
      if(!o.isMesh)return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      ext.union(o.geometry.boundingBox.clone().applyMatrix4(toLocal.clone().multiply(o.matrixWorld)));
    });
    assert.ok(ext.min.x>=-.001&&ext.max.x<=19.536&&ext.max.y<=4.05&&Math.max(-ext.min.z,ext.max.z)<=12.50,id+' '+JSON.stringify(ext));
    for(let x=0;x<19.50;x+=.26){
      const a=Math.max(0,x-.18),b=Math.min(19.50,x+.44);
      const zs=[...edgeAt(a),...edgeAt(b),...gondolaFootprint.filter(p=>p[0]>=a&&p[0]<=b).map(p=>p[1])];
      const checkSlice=clearanceBox(x-.16,x+.42,ext.min.y,ext.max.y,Math.min(...zs)-.17,Math.max(...zs)+.17);
      assert.deepEqual(check(basis,checkSlice,slotJoins,2),[],id+' fitted shell at '+[x,Math.min(...zs),Math.max(...zs)]);
      slices++;
    }
    const guide=lines.find(l=>l.number===tip.number).route(0,tip.index,false).legs.at(-1);
    const cars=bladeLines.filter(line=>line.tip===tip).flatMap(line=>line.path);
    for(let i=0;i<=1200;i++)cars.push(guide.sample(i/1200));
    for(const p of cars){
      const foot=deck+p.y;
      if(foot+2.65<y-.21||foot-.18>y+4.31)continue;
      const [u]=bladeLocal(area,[p.x,p.z]);
      carClear=Math.min(carClear,u-gondolaRear-2.2);
      assert.ok(u>gondolaRear+2.2,id+' car intrusion at '+[u,foot]);
    }
    for(const line of oreLines.filter(line=>line.tip===tip)){
      for(const [i,a] of line.axisPoints.slice(0,-1).entries()){
        const b=line.axisPoints[i+1],lo=y+ext.min.y-oreRim,hi=y+ext.max.y+oreRim;
        if(Math.max(a[1],b[1])<lo||Math.min(a[1],b[1])>hi)continue;
        const d=b[1]-a[1];
        const clip=(h)=>Math.max(0,Math.min(1,h));
        const k=d?clip((lo-a[1])/d):0,l=d?clip((hi-a[1])/d):1;
        const radial=Math.min(a[0]+(b[0]-a[0])*k,a[0]+(b[0]-a[0])*l)-gondolaRear;
        const side=Math.min(Math.abs(a[2]+(b[2]-a[2])*k),Math.abs(a[2]+(b[2]-a[2])*l))-12.50;
        const gap=Math.max(radial,side)-oreRim;
        oreClear=Math.min(oreClear,gap);
        assert.ok(gap>0,id+' ore duct intrusion at '+[a,b]);
      }
    }
  }
  t.diagnostic(slices+' shell sections, '+carClear.toFixed(2)+' m minimum car clearance and '+oreClear.toFixed(2)+' m minimum ore clearance');
});
