import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Matrix4,Raycaster,Vector3} from 'three';
import {bladeLines} from '../src/blade-guides.js';
import {bladeLocal,bladePoint,bladeStacks} from '../src/blade-plan.js';
import {finishes} from '../src/interior-finishes.js';
import {buildProcessor} from '../src/processor-hall.js';
import {processorFace,processorPlan,processorSection,processorSplice} from '../src/processor-plan.js';
import {buildPylons} from '../src/pylons.js';
import {lines} from '../src/pylon-layout.js';
import {deck} from '../src/ring-layout.js';
import {materials} from '../src/station.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const V=(...p)=>new Vector3(...p);
const m=finishes(),pylons=buildPylons(materials());
const entries=bladeStacks.map(stack=>{
  const root=new Group();
  const galleries=stack.decks.filter(area=>processorPlan(area)).map(area=>{
    const floor=new Group(),walls=wallList();root.add(floor);floor.position.y=area.y;
    const hall=buildProcessor(floor,m,walls.add,area);
    return {area,hall,walls: walls.walls,plan:processorPlan(area)};
  });
  root.updateMatrixWorld(true);
  const {tip}=stack;
  const shell=pylons.getObjectByName((tip.sign>0?'Upper':'Lower')+' docking pylon '+tip.number);
  assert.ok(shell);
  return {...stack,root,galleries,shell};
});
const axisOrigin=(area,u,y=area.y,t=0)=>{
  const [x,z]=bladePoint(area,u,t);
  return new Matrix4().makeRotationY(area.tip.axis.angle).setPosition(x,y,z);
};
const threshold=area=>area.crew.station-area.crew.x;
const hit=(objects,point,direction,far)=>
  new Raycaster(V(...point),V(...direction).normalize(),.00001,far).intersectObjects(objects);

test('eighteen galleries have a continuous first-person route and six shared separator chambers',t=>{
  let samples=0;
  for(const {tip,galleries} of entries){
    const halls=galleries.map(g=>g.hall);
    const structure=indexStructure(...halls);
    const plant=halls.flatMap(hall=>hall.children.filter(child=>child.name==='Continuous ore separator chamber'));
    assert.equal(plant.length,1,tip.name);
    assert.equal(new Set(galleries.map(x=>x.plan.name)).size,3,tip.name);
    for(const {area,plan,walls,hall} of galleries){
      const basis=axisOrigin(area,threshold(area));
      const local=plan.path.map(p=>{
        const [u,t]=bladeLocal(area,p);
        return [u-threshold(area),t];
      });
      assert.ok(Math.abs(local[0][0])<.00001&&Math.abs(local[0][1]+10.05)<.00001);
      assert.ok(Math.abs(local[1][0]+1.5)<.00001);
      const {y}=area;
      const left=bladePoint(area,threshold(area)-.24,-10.05);
      const above=hit(halls,[left[0],y+1.64,left[1]],[0,1,0],2.8)[0];
      assert.ok(above&&Math.abs(above.point.y-y-2.80)<.007,area.id+' lintel');
      for(const side of [-1,1]){
        const [x,z]=left;
        const a=area.tip.axis.angle;
        const jamb=hit(halls,[x,y+1.62,z],[side*Math.sin(a),0,side*Math.cos(a)],1.25)[0];
        assert.ok(jamb&&Math.abs(jamb.distance-1.20)<.006,area.id+' jamb on '+side);
      }

      for(const route of [local,local.toReversed()]){
        for(let i=1;i<route.length;i++){
          const [ax,az]=route[i-1],[bx,bz]=route[i];
          const count=Math.ceil(Math.hypot(bx-ax,bz-az)/.092);
          for(let j=1;j<=count;j++){
            const distance=(a,b,s)=>a+(b-a)*s;
            const x=distance(ax,bx,j/count),z=distance(az,bz,j/count);
            const [u,v]=bladePoint(area,threshold(area)+x,z);
            const [px,pz]=bladePoint(area,threshold(area)+distance(ax,bx,(j-1)/count),
              distance(az,bz,(j-1)/count));
            const got=resolve([px,pz],[u-px,v-pz],walls);
            assert.ok(Math.hypot(got[0]-u,got[1]-v)<.00001,area.id+' collider '+[x,z]);
            const r=visitorRadius;
            const body=clearanceBox(x-r,x+r,.0105,2.05,z-r,z+r);
            assert.deepEqual(structure(basis,body,[],1),[],area.id+' occupied clearance '+[x,z]);
            const bed=hit(halls,[u,y+.040,v],[0,-1,0],.086)[0];
            const roof=hit(halls,[u,y+1.64,v],[0,1,0],2.60)[0];
            assert.ok(bed&&Math.abs(bed.point.y-y)<.012,area.id+' floor '+[x,z]);
            assert.ok(roof&&roof.point.y-y>=2.05&&roof.point.y-y<=4.24,area.id+' roof '+[x,z]);
            samples++;
          }
        }
      }

      for(const {name,point:[x,z],target:[u,v],pitch} of plan.views){
        const dx=u-x,dz=v-z;
        const hits=hit(halls,[x,y+1.64,z],[dx,Math.hypot(dx,dz)*Math.tan(pitch),dz],22);
        assert.match(hits[0]?.object.material.name??'',/inspection glazing/,area.id+' '+name);
        const opaque=hits.find(({object})=>!object.material.transparent);
        assert.ok(opaque?.object.parent===plant[0],area.id+' '+name+' looking at '+opaque?.object.name);
        assert.ok(opaque.distance>3&&opaque.distance<11.8,area.id+' '+name+' distance '+opaque.distance);
      }
      const glass=hall.children[0].children.find(mesh=>mesh.material.transparent);
      assert.equal(glass?.castShadow,false);
    }
  }
  t.diagnostic(samples+' swept-route centers at ≤9.2 cm spacing');
});

test('the six chambers and eighteen galleries stay inside their curved blades and clear operating lift lines',t=>{
  let sections=0,minimum=Infinity;
  for(const {tip,galleries,shell} of entries){
    const hull=indexStructure(shell);
    for(const {area} of galleries){
      const gallery=clearanceBox(-13.69,.048,-.153,4.085,-12.049,-5.532);
      assert.deepEqual(hull(axisOrigin(area,threshold(area)),gallery,[],2),[],area.id+' gallery shell contact');
    }
    const {area}=galleries.find(({area})=>area.n===27);
    const {low,high,atY,casingAtY,inner}=processorSection(area);
    const boxAt=(a,b)=>clearanceBox(Math.min(casingAtY(a),casingAtY(b))+inner-.030,
      Math.max(casingAtY(a),casingAtY(b))+processorFace.outer+.030,a,b,processorFace.near-.066,processorFace.far+.125);
    for(let a=low-.056;a<high+.056;a+=.40){
      const b=Math.min(a+.40,high+.056);
      assert.deepEqual(hull(axisOrigin(area,0,0),boxAt(a,b),[],2),[],tip.name+' chamber shell contact at '+[a,b]);
      sections++;
    }
    const carPaths=bladeLines.filter(line=>line.tip===tip).flatMap(line=>line.path);
    const guide=lines.find(line=>line.number===tip.number).route(0,tip.index,false).legs.at(-1);
    for(let i=0;i<=1000;i++)carPaths.push(guide.sample(i/1000));
    for(const p of carPaths){
      const y=p.y+deck;
      if(y<low-2.7||y>high+2.7)continue;
      const [u,t]=bladeLocal(area,[p.x,p.z]);
      const far=Math.max(atY(y-.18),atY(y+2.65));
      const chamberEdge=Math.max(casingAtY(y-.18),casingAtY(y+2.65))+processorFace.outer;
      const radial=(t<-7.25&&t>-13.2)?far:chamberEdge;
      minimum=Math.min(minimum,u-radial-2.20);
      assert.ok(u>radial+2.20,tip.name+' cabin envelope at '+[u,y,t]);
    }
  }
  t.diagnostic(sections+' tapered chamber sections and '+minimum.toFixed(2)+' m minimum radial car separation');
});

test('both physical manifold openings pass a .24 m pipe without removing adjoining casing',()=>{
  for(const {tip,galleries} of entries){
    const {area,hall}=galleries.find(({area})=>area.n===27),{u,y}=processorSplice(area);
    const chamber=hall.getObjectByName('Continuous ore separator chamber');
    for(const s of [-1,1]){
      const t=s<0?processorFace.near:processorFace.far;
      const a=area.tip.axis.angle,dir=[-s*Math.sin(a),0,-s*Math.cos(a)];
      for(const dx of [-.24,0,.24])for(const dy of [-.24,0,.24]){
        const [x,z]=bladePoint(area,u+dx,t+s*.31);
        assert.equal(hit([chamber],[x,y+dy,z],dir,.68).length,0,tip.name+' manifold blocks '+[s,dx,dy]);
      }
      const [x,z]=bladePoint(area,u+.61,t+s*.31);
      assert.ok(hit([chamber],[x,y,z],dir,.68).length,tip.name+' lost neighboring casing');
    }
  }
});
