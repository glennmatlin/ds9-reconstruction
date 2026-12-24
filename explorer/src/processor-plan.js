import {bladePoint,bladeStacks} from './blade-plan.js';

export const processorThroat=Object.freeze({t:-10.05,width:2.40,height:2.80});
export const processorFloorEdge=Object.freeze([
  [0,-11.25],[0,-8.85],[-2.29,-8.85],[-3.16,-7.98],[-3.16,-5.65],
  [-13.02,-5.65],[-13.50,-6.13],[-13.50,-11.37],[-12.97,-11.90],
  [-2.96,-11.90],[-2.31,-11.25],
]);
export const processorFace=Object.freeze({inner:-15.45,outer:-2.16,near:-5.65,far:7.40});

const names=['Feed inspection gallery','Separator inspection gallery','Discharge inspection gallery'];
const route=[
  [0,-10.05],[-1.50,-10.05],[-3.25,-10.05],[-4.5,-8.35],[-6.45,-7.18],
  [-8.35,-7.10],[-11.60,-7.10],[-12.55,-7.49],
];
const threshold=area=>area.crew.station-area.crew.x;
const active=area=>area.n>=26&&area.n<=28;
const deckStack=area=>bladeStacks.find(({tip})=>tip===area.tip).decks;
const world=(area,[x,t])=>bladePoint(area,threshold(area)+x,t);

export function processorPlan(area){
  if(!active(area))return;
  const name=names[area.n-26];
  const path=route.map(p=>world(area,p)),center=path[5];
  return {name,center,path,views:[
    {name,point:center,target:world(area,[-9,1.35]),pitch:[.17,.03,-.12][area.n-26]*area.tip.sign},
    {name:'Ore vessel sightline',point:path.at(-1),target:world(area,[area.tip.sign>0?-10.30:-7.90,1.35]),pitch:.10},
  ]};
}

export function processorSection(area){
  const decks=deckStack(area).slice(24,29).sort((a,b)=>a.y-b.y);
  const floors=decks.slice(1,-1);
  const low=floors[0].y-.50,high=floors.at(-1).y+4.20;
  function atY(y){
    const i=decks.findIndex(deck=>deck.y>=y);
    const a=decks[i-1],b=decks[i];
    return threshold(a)+(threshold(b)-threshold(a))*(y-a.y)/(b.y-a.y);
  }
  const ledges=floors.flatMap(floor=>[[floor.y,threshold(floor)],[floor.y+3.94,threshold(floor)]]);
  function casingAtY(y){
    const i=ledges.findIndex(([h])=>h>=y);
    if(i<0)return ledges.at(-1)[1];
    if(i===0)return ledges[0][1];
    const [ay,au]=ledges[i-1],[by,bu]=ledges[i];
    return au+(bu-au)*(y-ay)/(by-ay);
  }
  const inner=area.tip.sign>0?processorFace.inner:-14.18;
  return {low,high,floors,atY,casingAtY,inner};
}

export function processorSplice(area){
  if(area.n!==27)return null;
  const y=area.y+6.65;
  return {u:processorSection(area).atY(y)-9,y};
}
