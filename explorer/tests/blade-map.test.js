import assert from 'node:assert/strict';
import {test} from 'node:test';
import {controlPlan} from '../src/control-plan.js';
import {processPlan} from '../src/processing-plan.js';
import {bladeMap,terminalMap} from '../src/blade-map.js';
import {bladeFloors,bladeLine,bladePoint,bladeStacks,fitNames,passageZ} from '../src/blade-plan.js';
import {deckMap} from '../src/map.js';
import {lines,terminals} from '../src/pylon-layout.js';
import {locate} from '../src/ring-layout.js';

function recording(){
  const words=[],labels=[];
  const ctx={
    beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){},closePath(){},
    save(){},restore(){},scale(){},drawImage(){},translate(){},rotate(){},
    measureText(text){return {width:text.length*6};},
    fillText(text){words.push(text);},
    fillRect(x,y,width,height){
      if(this.fillStyle==='#0c141ee8')labels.push([x,y,x+width,y+height]);
    },
  };
  const canvas={getContext:()=>ctx,dataset:{}};
  return {words,labels,ctx,canvas};
}

const slab=(x0,z0,x1,z1)=>[[x0,z0,x1,z0],[x1,z0,x1,z1],[x1,z1,x0,z1],[x0,z1,x0,z0]];
const walls=edges=>edges.map(([x1,z1,x2,z2])=>({x1,z1,x2,z2,r:.19}));
const conflict=([a,b,c,d],[e,f,g,h])=>a<g&&c>e&&b<h&&d>f;

test('all 246 service maps place rooms, lifts and the transverse passage on the fitted plans',()=>{
  assert.equal(bladeFloors.length,246);
  for(const area of bladeFloors){
    const {labels,drawLocator}=bladeMap(area.level);
    const plant=[2,3,4,26,27,28,41].includes(area.n);
    assert.equal(labels.length,plant?6:5);
    if(plant){
      const plan=area.n===41?controlPlan(area):processPlan(area);
      assert.deepEqual(labels[5],[...plan.center,plan.name]);
      const {ctx,words}=recording();
      drawLocator(ctx,plan.center);
      assert.ok(words.some(word=>word.includes(plan.name)));
    }
    assert.deepEqual(labels.slice(0,2).map(p=>p[2]),[fitNames[area.crew.role],fitNames[area.cargo.role]]);
    for(const [i,kind,title] of [[3,'crew','Deck lift'],[4,'cargo','Cargo lift']]){
      const stop=bladeLine(area.tip,kind).stops[area.n];
      assert.deepEqual(labels[i],[stop.x,stop.z,title]);
    }
    assert.deepEqual(labels[2],[...bladePoint(area,area.bridge,(passageZ[0]+passageZ[1])/2),'Cross passage']);
    const {ctx,words}=recording();
    drawLocator(ctx,locate(area.crew.pose,3,2));
    assert.ok(words.some(text=>text.includes('Floor '+area.n+'/42')));
    assert.ok(words.some(text=>text.includes('Y '+(area.y<0?'−':'+')+Math.abs(area.y).toFixed(1)+' m')));
    assert.ok(words.some(text=>text.includes(fitNames[area.crew.role]+' · Crew')));
    assert.ok(words.some(text=>text.includes('m from root')));
  }
});

test('terminal maps keep the real three lifts labelled as the visitor moves through the terminal',()=>{
  const saved=globalThis.document;
  globalThis.document={createElement:()=>recording().canvas};
  try{
    for(const tip of terminals){
      const {labels}=terminalMap(tip);
      const parent=lines.find(l=>l.number===tip.number);
      assert.deepEqual(labels.slice(0,3),[
        [0,0,'Lift '+parent.id],[0,4.1,'Deck lift'],[0,-4.1,'Cargo lift'],
      ]);
      const geometry={walls:{[tip.level]:walls(slab(-2.9,-6.6,48.43,6.6))}};
      const title={},walk={floor:tip.level,heading:0,point:[0,0]};
      const {canvas,words,labels:rects}=recording();
      const paint=deckMap(canvas,title,geometry,walk);
      for(const [point,room] of [
        [[-1.42,0],'Lift '+parent.id],[[-1.42,4.1],'Deck lift'],[[-1.42,-4.1],'Cargo lift'],
        [[4.51,0],'Reception'],[[9.37,-3.5],'Reception'],[[16,0],'Pressure gate'],
        [[26,0],'Transfer tube'],[[29.69,0],'Transfer tube'],[[44.78,0],'Outer lock'],
      ]){
        walk.point=point;words.length=0;rects.length=0;
        paint();
        assert.equal(title.textContent,tip.name+' · '+room);
        assert.equal(canvas.height-Number(canvas.dataset.plotHeight),144);
        assert.ok(Number(canvas.dataset.pixelsPerMeter)>0);
        for(const [,,name] of labels)assert.ok(words.includes(name),name+' near '+point);
        assert.ok(words.some(text=>text.includes('Floor 42/42')));
        assert.ok(rects.every((r,i)=>rects.slice(i+1).every(s=>!conflict(r,s))));
      }
    }
  }finally{
    if(saved===undefined)delete globalThis.document;
    else globalThis.document=saved;
  }
});

test('deckMap selects the pylon locator across upper and lower service decks',()=>{
  for(const {decks} of bladeStacks){
    const area=decks[21],vertices=slab(area.crew.station-14,-17,area.cargo.station+14,17)
      .map(([a,b,c,d])=>[...bladePoint(area,a,b),...bladePoint(area,c,d)]);
    const geometry={walls:{[area.level]:walls(vertices)}};
    const place=area.crew.id,walk={floor:area.level,point:locate(area.crew.pose,3,2),heading:.32,place};
    const {canvas,words}=recording(),title={};
    deckMap(canvas,title,geometry,walk)();
    assert.equal(title.textContent,place);
    assert.equal(canvas.dataset.plotHeight,'320');
    assert.ok(words.some(text=>text.includes(area.tip.name)&&text.includes('Floor 22/42')));
    assert.ok(words.some(text=>text.includes('Cross passage')||text.includes('Deck lift')));
  }
});
