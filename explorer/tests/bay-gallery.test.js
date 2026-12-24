import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {bayGallery} from '../src/bay-gallery.js';
import {finishes} from '../src/interior-finishes.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const deck=6.27,start=20.20,end=30.28,mid=25.24,z=-1.24;
const model=new Group(),m=finishes(),ground=wallList(),upper=wallList();
const radius=visitorRadius,identity=new Matrix4(),down=new Vector3(0,-1,0),ray=new Raycaster();
bayGallery(model,m,ground.add,upper.add);
model.updateMatrixWorld(true);
const scan=indexStructure(model);

function floor([x,z],h=8.42){
  ray.set(new Vector3(x,h,z),down);
  return ray.intersectObject(model)[0]?.point.y;
}

function motion(a,b,wall){
  const got=resolve(a,[b[0]-a[0],b[1]-a[1]],wall.walls);
  assert.ok(Math.hypot(got[0]-b[0],got[1]-b[1])<.001,'walking to '+b+' is stopped at '+got);
}

function standing(a,b,low,high){
  const p=clearanceBox(Math.min(a[0],b[0])-radius,Math.max(a[0],b[0])+radius,low,high,
    Math.min(a[1],b[1])-radius,Math.max(a[1],b[1])+radius);
  const hit=scan(identity,p,[],1)[0];
  assert.ok(!hit,'standing at '+b+' crosses '+JSON.stringify(hit));
}

test('a single upper route circles all four bayside edges and reaches the mezzanine landing',()=>{
  const tour=[
    [17.15,-3.45],[17.15,-14.42],[-17.15,-14.42],[-17.15,14.42],[17.15,14.42],
    [17.15,-3.45],[31.30,-3.45],[31.30,z],[end,z],
  ];
  for(const route of [tour,tour.toReversed()]){
    for(const [i,[b,d]] of route.slice(1).entries()){
      const [x,z]=route[i],steps=Math.ceil(Math.hypot(x-b,z-d)/.20);
      for(let j=0;j<steps;j++){
        const a=[x+(b-x)*j/steps,z+(d-z)*j/steps];
        const next=[x+(b-x)*(j+1)/steps,z+(d-z)*(j+1)/steps];
        motion(a,next,upper);
        assert.ok(Math.abs(floor(next)-deck)<.009,'gallery floor at '+next);
        standing(a,next,deck+.014,deck+2.05);
      }
    }
  }
  const rows=[[0,13.20],[0,-13.20],[15.90,0],[-15.90,0],[0,0]];
  for(const point of rows)assert.equal(floor(point),undefined,'launch aperture at '+point);
  assert.equal(ground.walls.length,3);
  for(const {x1,z1,x2,z2} of ground.walls){
    assert.ok(x1>=start&&x1<=end&&x2>=start&&x2<=end);
    assert.ok(z1>=-2.16&&z1<=-.32&&z2>=-2.16&&z2<=-.32);
  }
  for(const a of [[19.40,z],[23.0,-3.45],[31.30,-3.45]])standing(a,a,.012,2.05);
});

test('36 real stair rises meet the grade and the gallery with a clear two-way collision handoff',()=>{
  const rise=deck/36,tread=(end-start)/36;
  const heights=new Set();
  for(let i=0;i<36*8;i++){
    const x=start+(i+.26)*tread/8;
    const smooth=(x-start)/(end-start)*deck;
    const height=floor([x,z],smooth+.22);
    assert.ok(Math.abs(height-smooth)<.092,'tread at '+x+' is '+height+' versus '+smooth);
    heights.add(Math.round(height/rise));
  }
  assert.deepEqual([...heights],Array.from({length:37},(_,i)=>i));
  for(const direction of [-1,1]){
    const route=[19.40,start,mid,end,31.30];
    if(direction<0)route.reverse();
    for(const [i,b] of route.slice(1).entries()){
      const a=route[i],steps=Math.ceil(Math.abs(b-a)/.09);
      for(let j=0;j<steps;j++){
        const x=a+(b-a)*j/steps,u=a+(b-a)*(j+1)/steps;
        const at=Math.max(0,Math.min(deck,(Math.max(x,u)-start)/(end-start)*deck));
        motion([x,z],[u,z],u<mid?ground:upper);
        standing([x,z],[u,z],at+.25,at+2.05);
      }
    }
  }
  const stair=model.getObjectByName('Maintenance stair and enclosed stringers');
  const bounds=new Box3().setFromObject(stair,true);
  assert.ok(bounds.min.x>=start-.001&&bounds.max.x<=end+.001);
  assert.ok(bounds.min.z>=-2.161&&bounds.max.z<=-.319);
  const sideways=resolve([26,-2.67],[0,.6],ground.walls);
  assert.ok(sideways[1]<-2.44,'enclosed stair flank stops the ground walk');
  const rear=resolve([30.72,z],[-.61,0],ground.walls);
  assert.ok(rear[0]>30.57,'stair rear closes on the ground');
  const lead=resolve([19.68,z],[.69,0],upper.walls);
  assert.ok(lead[0]<19.90,'slot guard closes the upper leading edge');
  ray.set(new Vector3(30.54,.89,z),new Vector3(-1,0,0));
  const wall=ray.intersectObject(stair)[0];
  assert.ok(wall&&Math.abs(wall.point.x-end)<.001,'rear guard is a solid visible stair end');
});
