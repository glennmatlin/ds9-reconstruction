import assert from 'node:assert/strict';
import test from 'node:test';
import {annexRadius,lowerLoops} from '../src/annex-plan.js';
import {bladeStacks} from '../src/blade-plan.js';
import {columnMap} from '../src/column-map.js';
import {columnAt,columnFloors,columnLines,flowOnDeck} from '../src/column-plan.js';
import {columnLobbies,columnName,columnStarts} from '../src/column-stops.js';
import {upperHomes} from '../src/housing-plan.js';
import {interior} from '../src/interior.js';
import {galleryPlan} from '../src/lower-gallery.js';
import {deckMap,floorGrid} from '../src/map.js';
import {lane,midFloors} from '../src/midcore-plan.js';
import {mallPoint} from '../src/promenade-plan.js';
import {terminals} from '../src/pylon-layout.js';
import {arc,locate,ringLevel} from '../src/ring-layout.js';
import {plants,staffMap} from '../src/service-plan.js';
import {instrumentNames} from '../src/shaft-instruments.js';
import {shaftRoles} from '../src/shaft-machinery.js';
import {distributionRadius,supplyDecks} from '../src/supply-plan.js';
import {crownFloors,crownGate} from '../src/upper-plan.js';
import {spawn} from '../src/walk.js';

function canvasLog(){
  const words=[];
  const ctx={
    beginPath(){},moveTo(){},lineTo(){},closePath(){},arc(){},stroke(){},fill(){},
    scale(){},save(){},restore(){},translate(){},rotate(){},fillRect(){},
    measureText(text){return {width:6*text.length};},
    fillText(text){words.push(text);},drawImage(){},
  };
  return {words,canvas:{width:0,height:0,dataset:{},getContext:()=>ctx}};
}

const geometry=interior();
function withMaps(run){
  const previous=globalThis.document;
  globalThis.document={createElement:()=>canvasLog().canvas};
  try{
    const {canvas,words}=canvasLog(),title={};
    const walk={heading:0,balconyWalls:geometry.walls[2]};
    const draw=deckMap(canvas,title,geometry,walk);
    run((floor,point,place='Test location')=>{
      Object.assign(walk,{floor,point,place});
      words.length=0;
      draw();
      assert.ok(canvas.width>=370);
      assert.ok(Number(canvas.dataset.plotHeight)>0&&Number(canvas.dataset.plotHeight)<=canvas.height);
      assert.ok(Number(canvas.dataset.pixelsPerMeter)>0);
      return {words,title:title.textContent,plot:canvas.dataset.plotHeight,scale:canvas.dataset.pixelsPerMeter};
    });
  }finally{
    if(previous===undefined)delete globalThis.document;
    else globalThis.document=previous;
  }
}

test('each Lower Core floor labels its actual lifts, rooms and plant approaches',()=>{
  for(const area of columnFloors){
    const {labels}=columnMap(area.level);
    for(const name of [shaftRoles[area.number],instrumentNames[area.number],'Central spine'])
      assert.ok(labels.some(p=>p[2]===name),name);
    for(const line of columnLines){
      const stop=line.stops.find(s=>s.level===area.level);
      const labelled=labels.find(p=>p[2]===line.name);
      assert.deepEqual(labelled,stop?[stop.x,stop.z,line.name]:undefined);
    }
    assert.ok(labels.every(([x,z,name])=>Number.isFinite(x)&&Number.isFinite(z)&&name.length>0));
    if(area.gallery){
      const gallery=galleryPlan(area.number);
      assert.ok(labels.some(p=>p[2]==='West passage')&&labels.some(p=>p[2]==='East passage'));
      for(const {id} of gallery.rooms)assert.ok(labels.some(p=>p[2]===id),id);
    }else if(area.plant){
      assert.equal(labels.filter(p=>p[2]===area.plant.title).length,2);
    }
  }
});

test('the Lower Core locator and metric scale render at all 64 new starts',()=>withMaps(paint=>{
  const starts=[...columnStarts,...columnLobbies],grids=new Map();
  assert.equal(starts.length,64);
  for(const {level,point,name} of starts){
    const area=columnAt(level);
    if(!grids.has(level))grids.set(level,floorGrid(level,geometry.walls[level]));
    const grid=grids.get(level);
    assert.equal(grid.leak,false,area.title);
    assert.equal(grid.cells[grid.index(point)],2,name+' at '+point);
    const frame=paint(level,point,name),current=columnName(area,point).replace(/^L\d+ · /,'');
    assert.equal(frame.title,name);
    assert.equal(frame.plot,'320');
    assert.equal(frame.scale,'19.2');
    assert.ok(frame.words.includes('5 m'));
    assert.ok(frame.words.some(text=>text.includes('Level '+area.number)));
    assert.ok(frame.words.some(text=>text.includes('Y −'+Math.abs(area.y+20.5).toFixed(2)+' m')));
    assert.ok(frame.words.includes(current));
  }
}));

test('shared Lower Core levels restore the existing broad plant maps in both directions',()=>withMaps(paint=>{
  for(const area of columnFloors.filter(a=>a.plant)){
    const old=staffMap(area.plant);
    assert.equal(flowOnDeck(area,old.start),false);
    const overview=paint(area.level,old.start);
    assert.equal(overview.title,old.title);
    assert.ok(Number(overview.scale)<19.2&&Number(overview.plot)>320);
    const spine=paint(area.level,[0,0],area.title);
    assert.equal(spine.plot,'320');
    assert.ok(spine.words.some(label=>label.includes('Lower Core')));
    assert.equal(paint(area.level,old.start).scale,overview.scale);
  }
}));

test('earlier Promenade, terminal, ring, services and upper-core map modes still render',()=>withMaps(paint=>{
  const original=[
    [0,spawn],[0,mallPoint(104)],[1,[0,3.86]],[2,[0,-9.89]],[3,[0,5.30]],
    [ringLevel,[104,0]],[11,[0,16.10]],
    ...terminals.map(s=>[s.level,[2.71,0]]),
    ...plants.filter(p=>!columnAt(p.level)).map(p=>[p.level,staffMap(p).start]),
    ...upperHomes.map(h=>[h.level,arc(12.28)]),
    ...midFloors.filter(f=>f.level!==ringLevel).map(f=>[f.level,arc(30,lane)]),
    ...supplyDecks.map(f=>[f.level,arc(93,distributionRadius)]),
    ...lowerLoops.map(f=>[f.level,arc(149,annexRadius)]),
    ...crownFloors.map(f=>[f.level,crownGate(f.level)]),
    ...bladeStacks.map(s=>[s.decks[9].level,locate(s.decks[9].crew.pose,3,2)]),
  ];
  for(const [level,point] of original){
    const frame=paint(level,point);
    assert.ok(frame.title,level);
    if(frame.plot==='320'&&frame.scale==='19.2')assert.ok(frame.words.includes('5 m'),level);
  }
}));
