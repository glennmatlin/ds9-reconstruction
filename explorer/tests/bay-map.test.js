import assert from 'node:assert/strict';
import test from 'node:test';
import {bayUpper,docked,serviceBay,stair} from '../src/bay-plan.js';
import {landings} from '../src/hangar-layout.js';
import {interior} from '../src/interior.js';
import {deckMap} from '../src/map.js';
import {planRuler} from '../src/plan-ruler.js';
import {locate,ringLevel} from '../src/ring-layout.js';

function recording(){
  const words=[],floor=[],poses=[],turns=[],copies=[];
  const ctx={
    beginPath(){},moveTo(){},lineTo(){},closePath(){},stroke(){},arc(){},fill(){},rect(){},clip(){},
    save(){},restore(){},scale(){},
    drawImage(layer){copies.push(layer);},
    translate(x,z){poses.push([x,z]);},
    rotate(a){turns.push(a);},
    fillRect(x,z,w,d){if(this.fillStyle==='#274253')floor.push([x,z,w,d]);},
    fillText(s){words.push(s);},
    measureText(s){return {width:s.length*5.4};},
  };
  return {words,floor,poses,turns,copies,canvas:{dataset:{},getContext:()=>ctx}};
}

const geometry=interior();
assert.ok(geometry.walls[bayUpper].length>0);

function withMap(run){
  const previous=globalThis.document,backings=new Map();
  globalThis.document={createElement:()=>{
    const layer=recording();
    backings.set(layer.canvas,layer);
    return layer.canvas;
  }};
  try{
    const surface=recording(),title={},walk={heading:0};
    const paint=deckMap(surface.canvas,title,geometry,walk);
    run({title,surface,walk,paint:(floor,point)=>{
      Object.assign(walk,{floor,point,place:'Ring transit'});
      surface.words.length=0;surface.turns.length=0;surface.poses.length=0;surface.copies.length=0;
      paint();
      return {
        ...surface,
        title:title.textContent,
        pixelsPerMeter:Number(surface.canvas.dataset.pixelsPerMeter),
        plotHeight:Number(surface.canvas.dataset.plotHeight),
        layer:backings.get(surface.copies.at(-1)),
      };
    }});
  }finally{
    if(previous===undefined)delete globalThis.document;
    else globalThis.document=previous;
  }
}

const fillAt=(map,[x,y])=>map.layer.floor.some(([a,b,w,h])=>x>=a&&x<=a+w&&y>=b&&y<=b+h);
function offset(map,a,b){
  const s=map.pixelsPerMeter/2,[x,y]=map.poses.at(-1);
  return [x+(b[0]-a[0])*s,y+(b[1]-a[1])*s];
}

test('every bay draws the service annex, stair and upper balcony using the matching deck walls',()=>withMap(({paint,walk})=>{
  for(const {letter,pose} of landings){
    const point=[-8,14.8];
    walk.heading=pose.angle;
    const ground=paint(ringLevel,locate(pose,...point));
    assert.equal(ground.title,'Bay '+letter+' · Ground deck');
    assert.equal(ground.turns.at(-1),0,'North on the local drawing');
    assert.ok(ground.layer.floor.length>300,'Connected ground floor has no flood fill');
    assert.ok(ground.words.includes(docked(letter)?'Runabout':'Lift pit'));
    for(const label of ['Shuttle 1','Shuttle 2','Module cell','Service aisle','Stair up','5 m'])assert.ok(ground.words.includes(label),label);
    for(const local of [[20.05,-3.20],[22.20,-11.80],[20.80,5.70]]){
      assert.ok(fillAt(ground,offset(ground,point,local)),letter+' annex at '+local);
    }
    const groundScale=ground.pixelsPerMeter;
    const upper=paint(bayUpper,locate(pose,...point));
    assert.equal(upper.title,'Bay '+letter+' · Upper gallery');
    assert.notEqual(upper.layer,ground.layer);
    assert.ok(upper.layer.floor.length>300,'Upper gallery has no flood fill');
    assert.equal(upper.pixelsPerMeter,groundScale);
    assert.equal(upper.plotHeight,464);
    assert.equal(upper.canvas.height-upper.plotHeight,96);
    assert.ok(upper.words.some(s=>s.includes('+6.27 m')));
    for(const label of ['Perimeter gallery','Mezzanine','Stair down','Lift opening'])assert.ok(upper.words.includes(label),label);
    assert.ok(!upper.words.includes('Shuttle 1'));
    for(const local of [[-17.7,0],[17.7,5],[-4,-14.83],[31.2,-4]]){
      assert.ok(fillAt(upper,offset(upper,point,local)),letter+' balcony or mezzanine at '+local);
    }
    assert.ok(!fillAt(upper,offset(upper,point,[0,0])),letter+' opening is no floor');
    assert.ok(!fillAt(upper,offset(upper,point,[26,5])),letter+' ground shuttle is no upper floor');
  }
}));

test('the stair switches decks without changing map scale or the existing ring overview',()=>withMap(({paint})=>{
  const site=landings[2];
  const bottom=locate(site.pose,stair.x+.90,stair.z),top=locate(site.pose,stair.top-.90,stair.z);
  const ground=paint(ringLevel,bottom),gScale=ground.pixelsPerMeter;
  const upper=paint(bayUpper,top);
  assert.equal(ground.title,'Bay '+site.letter+' · Service stairs');
  assert.equal(upper.title,ground.title);
  assert.equal(upper.pixelsPerMeter,gScale);
  const mezz=paint(bayUpper,locate(site.pose,31,-4.2));
  assert.equal(mezz.layer,upper.layer,'Upper floor is cached per bay');
  assert.equal(mezz.title,'Bay '+site.letter+' · Mezzanine');
  assert.equal(serviceBay([104,0]),undefined);
  const ring=paint(ringLevel,[104,0]);
  assert.equal(ring.title,'Ring transit');
  assert.equal(ring.plotHeight,320);
  assert.equal(ring.pixelsPerMeter,19.2);
  assert.ok(ring.words.some(s=>s.includes('Nearest access')));
}));

test('the existing ruler measures the frozen upper plan and excludes its footer',()=>withMap(({paint})=>{
  const site=landings[0],frame=paint(bayUpper,locate(site.pose,31,-4.2));
  const measurement=recording().canvas,reading={},title={},clear={},close={};
  const elements={canvas:measurement,h2:title,output:reading,'[data-clear]':clear,'[data-close]':close};
  let opened=false;
  const dialog={querySelector:key=>elements[key],showModal(){opened=true;}};
  measurement.getBoundingClientRect=()=>({width:measurement.width/2,height:measurement.height/2,left:0,top:0});
  planRuler(dialog,frame.canvas)(frame.title);
  assert.ok(opened);
  assert.equal(title.textContent,frame.title);
  assert.equal(measurement.height,frame.plotHeight);
  measurement.onclick({clientX:60,clientY:40});
  measurement.onclick({clientX:60+5*frame.pixelsPerMeter/2,clientY:40});
  assert.match(reading.textContent,/^5\.00 m in plan/);
}));
