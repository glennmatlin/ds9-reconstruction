import {CylinderGeometry,TorusGeometry} from 'three';
import {box,group,put,slab} from './parts.js';
import {
  barRail,lipY,offsetLine,railHalf,railStrip,serviceNose,serviceShell,servingFace,servingWing
} from './bar-plan.js';

function frame(root,a,b,name){
  const fixture=group(name);
  fixture.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
  fixture.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);
  root.add(fixture);
  return [fixture,Math.hypot(b[0]-a[0],b[1]-a[1])];
}

function connect(wall,outline,thickness){
  for(let i=1;i<outline.length;i++)wall(...outline[i-1],...outline[i],thickness);
}

// The long fascia and the glass-resting surface share their bends. The
// lower shelf projects into the service aisle, under the level of the lip.
export function barCounter(root,m,wall){
  const rail=group('Five-sided guest rail');
  root.add(rail);
  const strip=(name,mat,outer,inner,y,h,bevel=0)=>{
    const solid=slab(rail,mat,railStrip(outer,inner),y,h,bevel);
    solid.name=name;
  };
  strip('Recessed toe',m.charcoal,.009,-.347,.100,.20);
  strip('Lower cabinet',m.bronze,.046,-.345,.461,.522);
  strip('Inset grille backing',m.glassDark,.083,.045,.484,.47);
  strip('Amber grille',m.amber,.094,.079,.50,.36);
  strip('Low footplate',m.brass,.131,.022,.22,.042);
  strip('Bottle trough',m.metal,.031,-.388,.744,.05,.005);
  strip('Retaining rail',m.bronze,-.361,-.387,.815,.091);
  strip('Raised service curb',m.charcoal,.103,-.043,.879,.217);
  strip('Under-lip facing',m.bronze,railHalf-.009,-railHalf,lipY-.066,.062,.008);
  strip('Continuous metal ledge',m.metal,railHalf,-railHalf,lipY-.021,.042,.009);
  const outer=offsetLine(barRail,railHalf);
  const inboard=offsetLine(barRail,-.389);
  for(let i=1;i<barRail.length;i++){
    const [face,len]=frame(rail,outer[i-1],outer[i],'Rolled outer edge');
    const lip=put(face,new CylinderGeometry(.043,.043,len+.013,10),m.brass,0,lipY-.034,-.009);
    lip.rotation.z=Math.PI/2;
    const ribCount=Math.floor(len/.117);
    for(let j=1;j<ribCount;j++){
      box(face,m.bronze,len*(j/ribCount-.5),.493,-.044,.032,.45,.039);
    }
    for(const x of [-1,1])box(face,m.trim,x*(len/2-.059),.504,-.046,.042,.471,.068);
  }
  for(const i of [0,outer.length-1]){
    const [end,len]=frame(rail,outer[i],inboard[i],'Gate end cap');
    box(end,m.metal,0,.468,0,len,.878,.038);
    box(end,m.brass,0,.917,0,len,.037,.058);
  }
  connect(wall,offsetLine(barRail,-.098),.298);
}

function readouts(g,m,z){
  for(const [i,x] of [-.155,.155].entries()){
    put(g,new TorusGeometry(.096,.013,6,26),m.brass,x,1.948,z);
    const display=put(g,new CylinderGeometry(.085,.085,.014,24),
      i?m.amber:m.teal,x,1.948,z-.006);
    display.rotation.x=Math.PI/2;
    for(let k=-1;k<=1;k++)box(g,m.charcoal,x,1.948+k*.039,z+.004,.135,.009,.007);
  }
}

function opening(root,m,a,b,name,controls){
  const [g,width]=frame(root,a,b,name);
  const w=width*.826, edge=w/2;
  box(g,m.charcoal,0,1.454,-.30,w+.02,.964,.10);
  box(g,m.glassDark,0,1.427,-.238,w-.048,.739,.043);
  for(const s of [-1,1]){
    box(g,m.bronze,s*(edge-.039),1.442,-.148,.078,.938,.289);
    box(g,m.brass,s*(edge-.041),1.462,.001,.046,.807,.028);
  }
  box(g,m.metal,0,1.012,-.132,w+.031,.051,.294);
  box(g,m.ink,0,1.045,-.124,w*.873,.016,.226);
  box(g,m.bronze,0,1.882,-.136,w+.03,.094,.334);
  box(g,m.luminous,0,1.822,-.104,w*.84,.019,.048);
  if(controls){
    box(g,m.charcoal,0,1.973,-.138,w,.282,.329);
    readouts(g,m,.038);
    const plate=put(g,new CylinderGeometry(.163,.168,.017,20),m.trim,0,1.063,-.126);
    plate.scale.z=.63;
    put(g,new TorusGeometry(.131,.009,6,24),m.bronze,0,1.077,-.126).rotation.x=Math.PI/2;
  }else{
    for(const y of [1.343,1.638]){
      box(g,m.metal,0,y,-.108,w-.095,.030,.215);
      for(let i=-1;i<=1;i++){
        const z=-.109;
        put(g,new CylinderGeometry(.075,.052,.125,10),m.trim,i*w*.24,y+.079,z);
        put(g,new CylinderGeometry(.070,.07,.004,10),m.glassDark,i*w*.24,y+.142,z);
      }
    }
  }
}

export function serviceIsland(root,m,wall){
  const g=group('Recessed dispensing island');
  root.add(g);
  const [cx,cz]=servingWing,[fx,fz]=servingFace;
  const [noseX,noseZ]=serviceNose;
  const scaled=(kx,kz)=>serviceShell.map(([x,z])=>[cx+(x-cx)*kx,cz+(z-cz)*kz]);
  const tier=(name,material,foot,y,h,chamfer=0)=>{
    slab(g,material,foot,y,h,chamfer).name=name;
  };
  tier('Stepped plinth',m.charcoal,scaled(.89,.88),.074,.148);
  tier('Bevel-sided lockers',m.bronze,scaled(.977,.977),.529,.763);
  tier('Serving worktop',m.metal,serviceShell,.939,.057,.01);
  tier('Hood support',m.charcoal,scaled(.55,.51),1.515,1.095);
  tier('Octagonal dispenser hood',m.bronze,scaled(.966,.96),2.155,.118,.023);
  tier('Recessed upper tier',m.metal,scaled(.855,.82),2.292,.141,.012);
  tier('Upper housing',m.charcoal,scaled(.77,.71),2.427,.139,.013);
  box(g,m.glassDark,noseX,.533,noseZ-.038,.813,.635,.038);
  for(let j=-4;j<=4;j++)box(g,m.brass,noseX+j*.08,.531,noseZ-.013,.023,.58,.02);
  for(const side of [-1,1]){
    box(g,m.metal,cx+side*.98,1.582,cz-.282,.102,1.227,1.384);
    for(const z of [-.51,0,.51]){
      box(g,m.glassDark,cx+side*1.046,1.555,cz+z-.29,.037,.862,.416);
      for(let i=0;i<4;i++)box(g,m.brass,cx+side*1.071,1.274+i*.177,cz+z-.29,.014,.027,.374);
    }
  }
  // The second, inset line on the drawing falls behind the worktop. Keep
  // the flanking alcoves separate so their shelves stop at the mitres.
  opening(g,m,[fx-.439,fz],[fx+.439,fz],'Central dispenser',true);
  const corners=scaled(.884,.858);
  for(const i of [2,4])opening(g,m,corners[i],corners[i+1],'Flanking crockery recess',false);
  connect(wall,[...serviceShell,serviceShell[0]],.036);
}
