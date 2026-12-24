import {lifeboatBanks,lifeboatOffsets,wellHalf} from './lifeboat-wells.js';
import {escapeBanks,escapeOffsets,escapeHalf} from './docking-escape.js';
import {axis,deck,locate,relative,ringLevel} from './ring-layout.js';

// The station register fixes the two totals and the Cardassian boat size.
// Key 7 on the elevation gives areas, not azimuths or launch directions.
const coreBearings=[43,202];
const habitat={kind:'habitat',section:'Habitat',code:'H',level:21,side:-1,
  start:269.6,r:260.56,entryY:-12.36,boardY:-18.30,width:5.05,
  stairs:{entry:1.94,pitch:1.62,flights:2,treads:17,run:5.10,landing:2.06}};
const lower={kind:'lower',section:'Core',code:'C',level:ringLevel,side:1,
  start:82.40,r:108,entryY:deck,boardY:deck,width:8.95};
const upper={kind:'upper',section:'Upper Core',code:'U',level:33,side:1,
  start:85.40,r:138.25,entryY:21.98,boardY:25.75,width:8.95,
  rise:{start:6.40,treads:22,run:6.60}};
const docking={kind:'docking',section:'Docking',code:'D',level:ringLevel,side:1,
  start:640.4,r:661,entryY:deck,boardY:-19.20,width:8.95,
  stairs:{entry:6.00,pitch:2.40,flights:4,treads:28,run:8.12,landing:2.34}};

function bank(data,theta,i){
  const {start,side,stairs,r,code,section,kind}=data;
  const a=axis(theta);
  const [x,z]=locate(a,start,0);
  const pose={x,z,angle:a.angle+(side<0?Math.PI:0)};
  const podX=(r-start)*side;
  const original=kind==='habitat';
  const offsets=original?lifeboatOffsets:escapeOffsets,half=original?wellHalf:escapeHalf;
  const face=podX-half;
  const gallery=stairs?stairs.entry+stairs.pitch*stairs.flights:face-3.88;
  const gate=stairs?[-stairs.run/2-stairs.landing,-stairs.run/2]:[-1.48,1.48];
  const id=code+(i+1),name=section+' lifeboats '+(i+1);
  const boats=offsets.map((t,j)=>({t,name:(original?'Lifeboat ':'ASRV ')+id+'-'+String(j+1).padStart(2,'0')}));
  const landing=stairs?Math.abs((gate[0]+gate[1])/2):0;
  const entry=stairs?stairs.entry-(original?.97:1.22):0;
  const foyer=stairs?stairs.entry-2*(stairs.entry-entry):0;
  return {...data,theta,pose,entry,foyer,gate,offsets,podX,face,gallery,half,id,name,boats,landing};
}

export const rescueBanks=[
  ...lifeboatBanks.map(({theta},i)=>bank(habitat,theta,i)),
  ...coreBearings.map((theta,i)=>bank(lower,theta,i)),
  ...coreBearings.map((theta,i)=>bank(upper,theta,i)),
  ...escapeBanks.map(({theta},i)=>bank(docking,theta,i))
];
export const portalHalf=1.27;
export const rescueCuts=kind=>rescueBanks.filter(b=>b.kind===kind).map(({theta,side})=>({theta,side,half:portalHalf}));

const byLevel=new Map();
for(const b of rescueBanks){
  const list=byLevel.get(b.level)??[];
  list.push(b);
  byLevel.set(b.level,list);
}

export function rescueAt(level,p){
  const list=byLevel.get(level);
  if(!list)return;
  for(const bank of list){
    const {pose,podX,half,width,stairs,gallery}=bank;
    if(Math.abs(p[0]-pose.x)>podX+11||Math.abs(p[1]-pose.z)>podX+11)continue;
    const [x,z]=relative(pose,p);
    if(x<0||x>podX+half||Math.abs(z)>width)continue;
    if(x<gallery){
      if(!stairs&&Math.abs(z)>1.52)continue;
      if(stairs&&Math.abs(z)>stairs.run/2+stairs.landing)continue;
      if(stairs&&x<bank.foyer&&Math.abs(z)>portalHalf+.1)continue;
    }
    return {bank,x,z};
  }
}

// Camera motion follows the pitch line. For floor surveys use the built
// horizontal tread under the same point, including each return landing.
export function rescueY({bank,x,z},treads=false){
  const {entryY,boardY,stairs,rise}=bank;
  if(x>=bank.gallery)return boardY;
  const progress=(d,count)=>{
    const f=Math.min(1,Math.max(0,d));
    return treads?Math.round(f*count)/count:f;
  };
  if(rise)return entryY+(boardY-entryY)*progress((x-rise.start)/rise.run,rise.treads);
  if(!stairs||x<stairs.entry)return entryY;
  const {entry,pitch,flights,treads:n,run}=stairs;
  const i=Math.min(flights-1,Math.floor((x-entry)/pitch));
  const f=progress(.5+z*(i%2?-1:1)/run,n);
  return entryY+(boardY-entryY)*(i+f)/flights;
}

export function bankLabel({bank,x,z}){
  if(x>bank.face){
    const boat=bank.boats.find(b=>Math.abs(z-b.t)<bank.half);
    if(boat)return boat.name;
  }
  if(x>=bank.gallery)return bank.name+' · Boarding';
  if(bank.stairs&&x>=bank.stairs.entry)return bank.name+' · Stairs';
  if(bank.rise&&x>=bank.rise.start&&x<=bank.rise.start+bank.rise.run)return bank.name+' · Stairs';
  return bank.name+' · Access';
}
