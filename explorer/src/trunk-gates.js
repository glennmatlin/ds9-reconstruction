import {MathUtils} from 'three';
import {batch,box,group} from './parts.js';
import {letters} from './fronts.js';
import {place} from './express.js';
import {atRing,deck,locate,relative} from './ring-layout.js';
import {throat,trunkHatches,trunkHalf,trunkHeight} from './trunk-plan.js';

const cut=1.15;
const shutterD=-.175;
const parkTop=2.90;
const corridorCeiling=3.30;
const stroke=1.447;

export function trunkGateCuts(level){
  return trunkHatches.filter(hatch=>hatch.level===level).map(({theta})=>({theta,side:1,half:cut}));
}

function sign(root,m,number,side){
  const plaque=group('Habitat access placard');
  plaque.rotation.y=side<0?Math.PI:0;
  plaque.position.set(0,1.577,shutterD+side*.174);
  root.add(plaque);
  box(plaque,m.bronze,0,0,0,1.43,.226,.077);
  box(plaque,m.glassDark,0,0,.044,1.361,.166,.026);
  letters(plaque,'ACCESS '+number,m.trim,1.17,0,.113,.060);
  for(const s of [-1,1])box(plaque,m.teal,s*.626,0,.060,.030,.094,.015);
}

function frame(m,number){
  const g=group('Crossover trunk lintel and pocket');
  const pocketHeight=parkTop-trunkHeight;
  // The two cheeks leave a continuous guide slot. The panel retracts
  // entirely inside it, inboard of the roof of the attached crawl tube.
  for(const s of [-1,1]){
    const face=shutterD+s*.127;
    box(g,m.wall,0,trunkHeight+pocketHeight/2,face,2*cut,pocketHeight,.050);
    box(g,m.metal,0,1.451,face,2*trunkHalf+.105,.102,.058);
    box(g,m.bronze,0,2.748,face+s*.028,1.327,.047,.027);
    for(const x of [-.41,0,.41])box(g,m.charcoal,x,2.516,face+s*.030,.219,.349,.025);
    sign(g,m,number,s);
  }
  box(g,m.wall,0,(parkTop+corridorCeiling)/2,shutterD,2*cut,corridorCeiling-parkTop,.300);
  box(g,m.wall,0,(trunkHeight+corridorCeiling)/2,.034,2*trunkHalf+.036,corridorCeiling-trunkHeight,.153);

  for(const s of [-1,1]){
    const shoulder=s*(cut+trunkHalf)/2,w=cut-trunkHalf;
    box(g,m.wall,shoulder,corridorCeiling/2,-.112,w,corridorCeiling,.420);
    box(g,m.charcoal,s*(trunkHalf+.069),.7,-.133,.138,1.40,.378);
    box(g,m.bronze,s*(trunkHalf+.056),.689,-.289,.112,1.378,.062);
    const readout=s*(trunkHalf+.233);
    box(g,m.charcoal,readout,1.052,-.326,.203,.523,.040);
    box(g,m.glassDark,readout,1.051,-.349,.167,.473,.021);
    for(const [i,tone] of [m.teal,m.amber,m.bronze].entries()){
      box(g,tone,readout,1.181-.119*i,-.361,.104,.046,.015);
    }
    box(g,m.metal,shoulder,.175,-.284,w-.030,.094,.123);
  }
  box(g,m.deck,0,-.056,-.093,2*trunkHalf,.112,.416);
  box(g,m.bronze,0,.002,shutterD,2*trunkHalf,.004,.139);
  box(g,m.cream,0,.005,-.292,2*trunkHalf-.065,.006,.038);
  return batch(g);
}

function shutter(m){
  const g=group('Vertical trunk shutter');
  const width=trunkHalf*2-.006;
  box(g,m.charcoal,0,.702,0,width,1.392,.071);
  for(const s of [-1,1]){
    box(g,m.bronze,0,.699,s*.040,width-.044,1.348,.016);
    box(g,m.wall,0,.698,s*.055,width-.145,1.194,.018);
    for(const x of [-.386,.386])box(g,m.charcoal,x,.682,s*.068,.041,1.079,.018);
    box(g,m.glassDark,0,.832,s*.064,.324,.126,.020);
    for(const x of [-.092,.092])box(g,x<0?m.amber:m.teal,x,.832,s*.080,.063,.036,.012);
    for(let i=0;i<5;i++)box(g,m.metal,0,.256+i*.049,s*.068,.469,.021,.013);
  }
  const leaf=batch(g);
  leaf.position.z=shutterD;
  return leaf;
}

export function buildTrunkGates(network,m,walls,roomDoors){
  const root=group('Habitat crossover access gates');
  network.add(root);
  const sharedFrames=new Map();
  const panel=shutter(m);
  for(const {area,theta,level} of trunkHatches){
    const pose=atRing(theta,throat);
    const name='Level '+area.number+' access hatch '+theta+'°';
    const gate=place(group(name),{...pose,y:area.y-deck});
    root.add(gate);
    if(!sharedFrames.has(area.number))sharedFrames.set(area.number,frame(m,area.number));
    const staticFrame=sharedFrames.get(area.number).clone();
    const leaf=panel.clone();
    gate.add(staticFrame,leaf);

    for(const s of [-1,1])for(const d of [-.274,-.124,.010]){
      walls[level](...locate(pose,s*trunkHalf,d),...locate(pose,s*cut,d),.094);
    }
    const [x1,z1]=locate(pose,-trunkHalf,shutterD),[x2,z2]=locate(pose,trunkHalf,shutterD);
    roomDoors.push({
      name,level,gap:{x1,z1,x2,z2,r:.064},
      near(point){
        const [u,d]=relative(pose,point);
        return Math.abs(u)<1.06&&Math.abs(d-shutterD)<1.94;
      },
      move(t){leaf.position.y=stroke*MathUtils.clamp(t,0,1);},
    });
  }
}
