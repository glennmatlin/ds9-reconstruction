import {batch,box,group} from './parts.js';
import {apartmentLiners} from './residential-windows.js';
import {windowFlat} from './window-flat.js';
import {fitFlat} from './flat-fit.js';
import {clear,depth} from './housing-plan.js';
import {locate,relative} from './ring-layout.js';

const entryHalf=.96,cutHalf=1.28,entryHeight=2.54,leafZ=.186;
const mouthWidth=2.16,mouthHeight=1.88,mouthY=1.64;
const closedLeaf=.492,openLeaf=1.464;

// The corridor-facing jamb and the room lining leave a pocket for each leaf.
function entrance(g,m,walls,half){
  const pocketEnd=2.04;
  for(const side of [-1,1]){
    const infill=side*(entryHalf+cutHalf)/2;
    const pocket=side*(cutHalf+pocketEnd)/2;
    const wing=side*(half+pocketEnd)/2;
    box(g,m.bronze,infill,entryHeight/2,.055,cutHalf-entryHalf,entryHeight,.11);
    box(g,m.wall,pocket,entryHeight/2,.085,pocketEnd-cutHalf,entryHeight,.050);
    box(g,m.wall,pocket,(entryHeight+clear)/2,.215,pocketEnd-cutHalf,clear-entryHeight,.31);
    box(g,m.wall,wing,clear/2,.215,half-pocketEnd,clear,.31);
    box(g,m.wall,side*(entryHalf+pocketEnd)/2,entryHeight/2,.305,pocketEnd-entryHalf,entryHeight,.13);
    box(g,m.charcoal,side*1.069,1.346,.040,.086,.63,.078);
    box(g,m.amber,side*1.069,1.472,.004,.034,.110,.008);
    box(g,m.bronze,side*2.123,1.33,.362,.142,2.66,.142);
    walls.push([side*entryHalf,.18,side*half,.18,.168]);
    walls.push([side*2.123,.369,side*half,.355,.090]);
  }
  box(g,m.wall,0,(entryHeight+3.30)/2,.185,2*cutHalf,3.30-entryHeight,.37);
  box(g,m.bronze,0,entryHeight+.073,.343,2*entryHalf+.38,.13,.062);
  box(g,m.metal,0,2.927,-.012,1.47,.361,.032);
  box(g,m.glassDark,0,2.927,-.029,1.395,.304,.014);
  for(const side of [-1,1]){
    box(g,m.bronze,side*1.122,1.30,-.026,.169,2.6,.061);
    box(g,m.bronze,side*.97,2.72,-.026,.447,.157,.061).rotation.z=-side*.68;
    box(g,m.trim,side*1.18,1.49,-.061,.017,.44,.023);
    box(g,m.teal,side*1.123,1.43,-.058,.072,.093,.025);
  }
  box(g,m.bronze,0,2.596,-.019,1.86,.065,.043);
}

function windows(g,m,walls,half,centers){
  const low=mouthY-mouthHeight/2,high=mouthY+mouthHeight/2;
  const wallDepth=.16,z=depth-wallDepth/2;
  box(g,m.wall,0,low/2,z,2*half,low,wallDepth);
  box(g,m.wall,0,(clear+high)/2,z,2*half,clear-high,wallDepth);
  let start=-half;
  for(const center of centers){
    const left=center-mouthWidth/2;
    box(g,m.wall,(start+left)/2,mouthY,z,left-start,mouthHeight,wallDepth);
    box(g,m.bronze,center,low-.043,depth-.173,mouthWidth+.066,.086,.045);
    box(g,m.charcoal,center,high+.052,depth-.174,mouthWidth+.064,.104,.045);
    for(const side of [-1,1]){
      box(g,m.bronze,center+side*(mouthWidth/2+.025),mouthY,depth-.173,.050,mouthHeight,.045);
    }
    start=center+mouthWidth/2;
  }
  box(g,m.wall,(start+half)/2,mouthY,z,half-start,mouthHeight,wallDepth);
  walls.push([-half,depth-.226,half,depth-.226,.075]);
}

function perimeter(g,m,walls,half,centers){
  const sill=-.025,lining=.18,front=.37,back=depth-.16;
  box(g,m.deck,0,-.07,(depth+sill)/2,2*half,.14,depth-sill);
  box(g,m.charcoal,0,clear+.07,(depth+sill)/2,2*half,.14,depth-sill);
  for(const side of [-1,1]){
    const x=side*(half-lining/2),z=(front+back)/2,length=back-front;
    box(g,m.wall,x,clear/2,z,lining,clear,length);
    box(g,m.charcoal,side*(half-lining-.015),.124,z,.044,.248,length);
    box(g,m.bronze,side*(half-lining-.020),3.045,z,.057,.098,length);
    walls.push([x,front,x,back,.133]);
  }
  entrance(g,m,walls,half);
  windows(g,m,walls,half,centers);
}

function automatic(m){
  const g=group('Quarter entrance leaf');
  box(g,m.bronze,0,entryHeight/2,0,closedLeaf*2,entryHeight-.028,.078);
  for(const side of [-1,1]){
    box(g,m.wall,0,1.311,side*.042,.901,2.283,.018);
    box(g,m.metal,0,1.426,side*.053,.775,.058,.014).rotation.z=.20;
    box(g,m.rust,0,.424,side*.052,.652,.152,.016);
  }
  const prototype=batch(g);
  return (localGroup,{pose,level})=>{
    const track=group('Automatic quarters entrance');
    const leaves=[prototype.clone(),prototype.clone()];
    for(const leaf of leaves)leaf.position.z=leafZ;
    leaves[0].scale.x=-1;
    track.add(...leaves);
    localGroup.add(track);
    const [x1,z1]=locate(pose,-entryHalf,leafZ),[x2,z2]=locate(pose,entryHalf,leafZ);
    const door={
      level,gap:{x1,z1,x2,z2,r:.086},
      near(point){
        const [u,d]=relative(pose,point);
        return Math.abs(u)<1.57&&Math.abs(d-leafZ)<1.97;
      },
      move(t){
        const x=closedLeaf+(openLeaf-closedLeaf)*t;
        leaves[0].position.x=-x;
        leaves[1].position.x=x;
      }
    };
    door.move(0);
    return door;
  };
}

export function flatShell(m,large,byWindow=false){
  const {mesh:fit,walls,path}=(byWindow?windowFlat:fitFlat)(m,large);
  const g=group(large?'Four-bay habitat quarters':'Two-bay habitat quarters');
  g.add(fit);
  apartmentLiners(g,m,large);
  perimeter(g,m,walls,large?5.74:2.83,large?[-4.2,-1.4,1.4,4.2]:[-1.4,1.4]);
  return {mesh:batch(g),walls,path,door:automatic(m)};
}
