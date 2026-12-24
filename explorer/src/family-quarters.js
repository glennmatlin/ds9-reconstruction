import * as THREE from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {relative,ringLevel} from './ring-layout.js';
import {family,familyPlace} from './family-plan.js';
import {bayCenters,bayEdges,frontHalf} from './five-bay.js';
import {familyFront,familyRear,familyWindows} from './family-bays.js';

const rearHalf=7.27,partition=4.89,bathPartition=4.68,ceiling=3.30;
const halfDoor=1.107,doorY=2.56,doorD=.205;
const bedroomOpening=[11.10,12.79];

// The Stage 4 plan preserves a five-bay residential frontage. Manual
// pp. 106–107 supplies the Habitat Ring and large residential program.
// The published quarters schematic places work, sitting, and dining between
// the two sleeping rooms. Furniture dimensions and wet rooms are fitted.
function subgroup(root,name,x,z,a=0){
  const g=group(name);
  g.position.set(x,0,z);
  g.rotation.y=a;
  root.add(g);
  return g;
}
function rect(x,d,w,h,c=.064){
  const [a,b,u,v]=[x-w*.5,x+w*.5,d-h*.5,d+h*.5];
  return [[a+c,u],[b-c,u],[b,u+c],[b,v-c],[b-c,v],[a+c,v],[a,v-c],[a,u+c]];
}
function collision(g,wall,points,r=.022){
  const a=g.rotation.y,c=Math.cos(a),s=Math.sin(a);
  const p=points.map(([u,d])=>[g.position.x+c*u+s*d,g.position.z-s*u+c*d]);
  for(const [i,v] of p.entries())wall(...v,...p[(i+1)%p.length],r);
}
function edge(g,m,a,b,y,h,w){
  const [u,d]=a,[v,e]=b;
  const o=box(g,m,(u+v)*.5,y,(d+e)*.5,Math.hypot(v-u,e-d),h,w);
  o.rotation.y=-Math.atan2(e-d,v-u);
}
function disk(g,m,x,y,z,top,bottom,h,n=18){
  return put(g,new THREE.CylinderGeometry(top,bottom,h,n),m,x,y,z);
}
function wallLine(g,m,wall,a,b){
  edge(g,m.wall,a,b,ceiling*.5,ceiling,.14);
  edge(g,m.charcoal,a,b,.095,.19,.184);
  edge(g,m.bronze,a,b,3.135,.13,.154);
  wall(...a,...b,.101);
}
function breakWall(g,m,wall,x,a,b,gaps){
  let current=a;
  for(const [from,to] of [...gaps,[b,b]]){
    if(from>current)wallLine(g,m,wall,[x,current],[x,from]);
    if(to>from){
      edge(g,m.wall,[x,from],[x,to],(ceiling+2.622)*.5,ceiling-2.622,.14);
      for(const z of [from,to]){
        box(g,m.bronze,x,1.318,z,.159,2.64,.081);
      }
    }
    current=to;
  }
}
function shell(g,m,wall){
  const rearD=familyRear(rearHalf);
  const frontD=familyFront(frontHalf);
  const outline=[
    [-rearHalf,0],[rearHalf,0],[rearHalf,rearD],
    ...bayEdges.toReversed().map(x=>[x,familyFront(x)+.038]),[-rearHalf,rearD],
  ];
  slab(g,m.deck,outline,-.076,.152);
  slab(g,m.charcoal,outline,ceiling+.070,.14);
  for(const side of [-1,1]){
    const rear=[side*(rearHalf-.096),rearD],front=[side*(frontHalf-.096),frontD];
    wallLine(g,m,wall,[rear[0],.001],rear);
    wallLine(g,m,wall,rear,front);
    wallLine(g,m,wall,[side*halfDoor,.096],[side*rearHalf,.096]);
    box(g,m.bronze,side*(halfDoor+.045),doorY*.5,.087,.091,doorY,.153);
    box(g,m.metal,side*(halfDoor+.073),1.32,.016,.071,2.56,.026);

    breakWall(g,m,wall,side*bathPartition,.154,4.10,[[1.28,3.00]]);
    wallLine(g,m,wall,[side*bathPartition,4.10],[side*rearHalf,4.10]);

    // The wall and doorway in each end bay belong to the filmed room.
    // The bath and storage walls stand independently behind its rear curve.
    const split=[side*partition,familyRear(partition)];
    const p=[side*(rearHalf+partition)/2,familyRear((rearHalf+partition)/2)];
    wallLine(g,m,wall,rear,p);
    wallLine(g,m,wall,p,split);
    breakWall(g,m,wall,split[0],split[1],familyFront(partition),[bedroomOpening]);
    for(const d of [split[1],familyFront(partition)-.112]){
      box(g,m.charcoal,side*partition,1.611,d,.216,3.222,.158);
      box(g,m.bronze,side*(partition-.123),1.346,d,.055,2.53,.089);
    }
  }
  box(g,m.wall,0,(ceiling+doorY)*.5,.086,halfDoor*2,ceiling-doorY,.143);
  box(g,m.bronze,0,doorY+.047,.0935,halfDoor*2,.090,.187);
  box(g,m.brass,0,.003,.115,halfDoor*2,.006,.23);
}

function washroom(g,m,wall,s){
  const sink=subgroup(g,'Washbasin and vanity',s*5.86,.70);
  const plan=rect(0,0,1.81,.720,.103);
  slab(sink,m.charcoal,plan,.132,.244,.014);
  slab(sink,m.metal,plan,.460,.657,.012);
  slab(sink,m.trim,plan,.817,.104,.015);
  for(const x of [-.46,.46]){
    box(sink,m.bronze,x,.473,.367,.727,.478,.044);
    box(sink,m.metal,x,.535,.394,.341,.034,.026);
  }
  disk(sink,m.bronze,.300,.874,.022,.234,.221,.024,22);
  disk(sink,m.glassDark,.300,.890,.022,.181,.181,.015,22);
  box(sink,m.metal,.30,.935,-.175,.055,.158,.051);
  box(sink,m.metal,.30,1.005,-.083,.051,.051,.195);
  box(sink,m.charcoal,0,1.61,-.338,1.47,.784,.091);
  box(sink,m.glassDark,0,1.621,-.282,1.359,.703,.032);
  box(sink,m.luminous,0,2.041,-.270,1.32,.048,.056);
  collision(sink,wall,rect(0,.020,1.854,.805,.052));

  const wet=subgroup(g,'Enclosed wet tray',s*6.30,3.06);
  const tray=rect(0,0,1.453,1.777,.142);
  slab(wet,m.metal,tray,.025,.049,.015);
  box(wet,m.wall,s*.659,1.43,0,.121,2.86,1.68);
  box(wet,m.metal,0,1.451,.823,1.371,2.894,.113);
  box(wet,m.bronze,s*.566,1.742,.263,.092,.364,.523);
  box(wet,m.metal,s*.512,2.140,.284,.215,.067,.245);
  for(const z of [-.66,.55])box(wet,m.bronze,-s*.626,1.10,z,.135,2.18,.125);
  collision(wet,wall,rect(0,0,1.47,1.822,.060));
}

function galley(g,m,wall){
  const cabinet=subgroup(g,'Galley and food slot',-3.00,.665);
  const plan=rect(0,0,3.27,1.00,.132);
  slab(cabinet,m.charcoal,plan,.117,.234);
  slab(cabinet,m.wall,plan,.475,.683);
  slab(cabinet,m.metal,plan,.858,.088,.014);
  box(cabinet,m.bronze,0,.522,.477,3.082,.539,.069);
  for(const x of [-1.13,0,1.13]){
    box(cabinet,m.charcoal,x,.592,.516,.743,.075,.025);
    box(cabinet,m.bronze,x,1.599,-.335,.952,1.403,.284);
  }
  box(cabinet,m.charcoal,.089,1.535,-.104,1.627,1.216,.268);
  box(cabinet,m.glassDark,.089,1.614,.034,1.375,.767,.030);
  box(cabinet,m.ink,-.136,1.395,.055,.767,.386,.021);
  box(cabinet,m.metal,-.136,1.207,.248,.831,.066,.449);
  for(let i=0;i<5;i++)box(cabinet,i===1?m.amber:m.teal,.623,1.829-i*.096,.053,.209-i*.018,.028,.025);
  box(cabinet,m.luminous,-.142,1.978,.061,.733,.029,.037);
  box(cabinet,m.charcoal,0,2.295,-.016,3.256,.185,.881);
  collision(cabinet,wall,rect(0,.005,3.30,1.07,.075));

  const island=subgroup(g,'Cooking island and preparation counter',-2.89,3.72,.048);
  const worktop=rect(0,0,2.52,.92,.186);
  slab(island,m.charcoal,rect(0,0,2.17,.721,.154),.168,.336);
  slab(island,m.rust,rect(0,0,2.32,.803,.149),.553,.585);
  slab(island,m.bronze,worktop,.883,.149,.013);
  slab(island,m.metal,rect(0,0,2.42,.845,.136),1.007,.094,.012);
  slab(island,m.glassDark,rect(-.506,.034,.935,.621,.087),1.061,.019);
  for(const x of [-.742,-.303])disk(island,m.charcoal,x,1.078,.033,.143,.144,.018,14);
  slab(island,m.trim,rect(.574,-.038,.681,.495,.041),1.070,.047);
  for(const x of [-.64,.51]){
    box(island,m.charcoal,x,.635,-.416,.781,.301,.036);
    box(island,m.bronze,x,.725,-.445,.543,.048,.031);
  }
  collision(island,wall,rect(0,0,2.56,.946,.17));
}

function bed(g,m,wall,x,z,angle,wide){
  const sleeper=subgroup(g,'Built-in sleeping platform',x,z,angle);
  const w=wide?1.70:.91,d=2.123,plan=rect(0,0,w,d,.113);
  slab(sleeper,m.charcoal,plan,.151,.302,.011);
  box(sleeper,m.metal,0,.284,0,w*.91,.246,d*.879);
  function mattress(y){
    slab(sleeper,m.metal,plan,y-.057,.126,.018);
    slab(sleeper,m.pads,rect(0,0,w*.929,d*.943,.093),y+.066,.118,.020);
    slab(sleeper,m.cover,rect(0,.255,w*.885,d*.650,.061),y+.150,.033,.017);
    const pillows=wide?[-.394,.394]:[0];
    for(const x0 of pillows){
      slab(sleeper,m.trim,rect(x0,-.707,w*(wide?.378:.668),.352,.069),y+.192,.084,.020);
    }
  }
  mattress(.491);
  box(sleeper,m.wall,0,.678,-.973,w,.738,.123);
  box(sleeper,m.bronze,0,.813,-.895,w*.831,.224,.067);
  collision(sleeper,wall,rect(0,0,w+.055,d+.046,.10));
}

function closet(g,m,wall,x,z,w,length,angle=0){
  const o=subgroup(g,'Household storage',x,z,angle);
  const plan=rect(0,0,w,length,.060);
  slab(o,m.charcoal,plan,.119,.237);
  box(o,m.wall,0,1.211,0,w-.026,2.057,length-.025);
  box(o,m.bronze,0,2.266,0,w,.109,length);
  for(const side of [-1,1]){
    box(o,m.metal,0,.526+side*.206,-length*.496,w-.113,.343,.031);
    box(o,m.bronze,0,.535+side*.206,-length*.524,w*.31,.031,.031);
  }
  collision(o,wall,plan);
}

function sofa(g,m,wall,x,z,angle,r=2.53){
  const seat=subgroup(g,'Living room settee',x,z,angle);
  const plan=rect(0,0,r,.855,.153);
  slab(seat,m.charcoal,plan,.108,.212,.012);
  slab(seat,m.bronze,plan,.314,.198,.015);
  slab(seat,m.pads,rect(0,.052,r-.146,.677,.119),.478,.160,.022);
  box(seat,m.charcoal,0,.708,-.298,r-.101,.595,.231).rotation.x=-.13;
  for(const u of [-1,0,1]){
    const x0=u*(r*.309);
    box(seat,m.pads,x0,.746,-.156,r*.285,.476,.136).rotation.x=-.13;
    box(seat,m.cover,x0,.492,.233,r*.274,.031,.186);
  }
  for(const x0 of [-r*.449,r*.449])box(seat,m.bronze,x0,.625,.046,.143,.428,.632);
  collision(seat,wall,plan);
}
function dining(g,m,wall){
  const table=subgroup(g,'Family dining alcove',-3.37,10.68,.050);
  const plan=rect(0,0,1.75,1.015,.21);
  slab(table,m.charcoal,rect(0,0,.833,.574,.116),.103,.203);
  slab(table,m.bronze,rect(0,0,.552,.361,.094),.343,.442);
  slab(table,m.charcoal,plan,.693,.103,.015);
  slab(table,m.trim,plan,.754,.068,.011);
  collision(table,wall,rect(0,0,1.79,1.052,.14));
  for(const s of [-1,1]){
    const seat=subgroup(g,'Dining chair',-3.37,10.68+s*.88,s>0?0:Math.PI);
    disk(seat,m.charcoal,0,.058,0,.21,.239,.116);
    disk(seat,m.metal,0,.252,0,.080,.085,.301);
    slab(seat,m.metal,rect(0,0,.439,.402,.064),.426,.076,.011);
    slab(seat,m.pads,rect(0,0,.400,.374,.058),.491,.069,.022);
    box(seat,m.bronze,0,.678,.186,.411,.442,.085).rotation.x=.08;
    box(seat,m.pads,0,.707,.128,.341,.327,.062).rotation.x=.08;
    collision(seat,wall,rect(0,.023,.468,.541,.047));
    disk(table,m.metal,s*.46,.801,-s*.13,.187,.174,.022);
    disk(table,m.glassDark,s*.57,.868,-s*.33,.047,.038,.143,9);
  }
}

function chair(g,m,wall,x,z,angle,w=.82){
  const seat=subgroup(g,'Upholstered armchair',x,z,angle);
  slab(seat,m.charcoal,rect(0,0,w,.740,.133),.170,.335);
  slab(seat,m.pads,rect(0,.051,w-.174,.543,.109),.476,.158,.019);
  box(seat,m.bronze,0,.686,-.281,w-.081,.518,.179).rotation.x=-.125;
  box(seat,m.cover,0,.742,-.178,w-.213,.433,.104).rotation.x=-.125;
  for(const s of [-1,1])box(seat,m.bronze,s*(w/2-.060),.568,.039,.128,.335,.622);
  collision(seat,wall,rect(0,0,w+.029,.775,.053));
}

function living(g,m,wall){
  slab(g,m.cover,rect(0,11.07,3.63,3.52,.31),.005,.010);
  sofa(g,m,wall,0,10.08,0,2.72);
  for(const s of [-1,1])chair(g,m,wall,s*1.36,11.98,Math.PI-s*.167);
  const table=subgroup(g,'Low living room table',0,11.21,.092);
  const plan=rect(0,0,1.37,.682,.132);
  slab(table,m.charcoal,rect(0,0,.789,.396,.069),.065,.129);
  slab(table,m.bronze,rect(0,0,.608,.323,.065),.249,.204);
  slab(table,m.trim,plan,.398,.084,.011);
  slab(table,m.cover,rect(-.317,.045,.231,.308,.027),.462,.042);
  disk(table,m.metal,.211,.495,-.136,.102,.074,.077,12);
  collision(table,wall,rect(0,0,1.405,.712,.098));
}

function desk(g,m,wall,x,z,a,w,main){
  const unit=subgroup(g,main?'Concourse-facing work station':'Personal study nook',x,z,a);
  const plan=rect(0,0,w,.934,.132);
  slab(unit,m.bronze,plan,.835,.167,.018);
  slab(unit,m.wall,rect(0,0,w-.092,.859,.105),.948,.063);
  for(const s of [-1,1]){
    box(unit,m.charcoal,s*(w*.5-.26),.370,-.087,.45,.741,.643);
    box(unit,m.bronze,s*(w*.5-.26),.581,.250,.321,.068,.039);
  }
  box(unit,m.charcoal,-.187,1.187,-.206,.88,.491,.210).rotation.x=-.13;
  box(unit,m.glassDark,-.187,1.211,-.088,.726,.362,.038).rotation.x=-.13;
  for(let i=0;i<5;i++)box(unit,i===2?m.amber:m.teal,-.208,1.336-i*.051,-.058,.52-(i%3)*.080,.017,.012);
  slab(unit,m.metal,rect(-.155,.17,.610,.209,.048),.995,.029);
  slab(unit,m.cover,rect(.561,.11,.383,.298,.046),1.006,.054);
  collision(unit,wall,rect(0,0,w+.054,.973,.080));
}

function niches(g,m,wall,s){
  const casework=subgroup(g,'Bedroom personal niches',s*7.60,11.70,-s*Math.PI/2);
  box(casework,m.charcoal,0,1.057,-.004,1.34,2.114,.358);
  box(casework,m.bronze,0,1.416,.183,1.24,1.125,.063);
  box(casework,m.wall,0,1.416,.221,1.12,.995,.029);
  for(const y of [.939,1.332,1.814]){
    box(casework,m.metal,0,y,.299,1.172,.073,.206);
    box(casework,m.amber,0,y-.041,.401,.973,.020,.014);
  }
  for(const x of [-.360,.265])slab(casework,m.cover,rect(x,.284,.238,.144,.031),1.455,.109);
  collision(casework,wall,rect(0,.09,1.36,.65,.043));
}

function coffers(g,m,wall){
  const d=1.41;
  for(const s of [-1,1]){
    const x=s*2.40;
    box(g,m.charcoal,x,1.372,d,.287,2.744,.283);
    box(g,m.bronze,x,1.372,d+.153,.219,2.697,.060);
    box(g,m.amber,x,1.770,d+.192,.084,.291,.020);
    const brace=box(g,m.bronze,s*1.988,2.865,d,1.054,.263,.331);
    brace.rotation.z=-s*.49;
    wall(x,d-.144,x,d+.169,.160);
  }
  box(g,m.charcoal,0,3.079,d,3.16,.363,.497);
  box(g,m.bronze,0,2.891,d,3.17,.105,.452);
  box(g,m.luminous,0,2.826,d+.058,2.55,.034,.151);
  for(const x of [-4.25,0,4.25]){
    for(const z of [3.59,6.55]){
      box(g,m.charcoal,x,3.207,z,2.86,.178,2.53);
      for(const s of [-1,1])box(g,m.bronze,x+s*1.357,3.114,z,.189,.098,2.478);
      box(g,m.wall,x,3.125,z,2.46,.094,2.269);
      for(let i=0;i<6;i++){
        const d=z+(i-2.5)*.366;
        box(g,m.charcoal,x,3.062,d,2.44,.057,.211);
        box(g,m.luminous,x,3.026,d,2.164,.032,.053);
      }
    }
  }
  for(const x of [-1.42,1.42]){
    const z=familyRear(x);
    box(g,m.charcoal,x,1.641,z,.248,3.282,.244);
    box(g,m.bronze,x,1.68,z-.137,.183,3.10,.052);
    wall(x,z-.107,x,z+.107,.128);
  }
  for(const [a,b] of [[-partition,-1.42],[-1.42,1.42],[1.42,partition]]){
    const u=[a,familyRear(a)],v=[b,familyRear(b)];
    edge(g,m.bronze,u,v,3.139,.228,.328);
    edge(g,m.luminous,u,v,2.995,.045,.058);
  }
  for(const x of bayCenters){
    const width=Math.abs(x)>5?1.09:1.37;
    const at=(u,d)=>{
      const half=rearHalf+(frontHalf-rearHalf)*d-.13;
      const a=x+u*Math.min(width,half-Math.abs(x));
      const low=familyRear(a)+.24,high=familyFront(a)-.207;
      return [a,low+(high-low)*d];
    };
    const panel=[[ -1,0],[1,0],[1,1],[-1,1]].map(([u,d])=>at(u,d));
    slab(g,m.charcoal,panel,3.238,.124);
    for(const q of [-1,1])edge(g,m.bronze,at(q,.02),at(q,.98),3.153,.061,.116);
    for(const d of [.32,.58,.84]){
      edge(g,m.metal,at(-.93,d),at(.93,d),3.165,.062,.201);
      edge(g,m.luminous,at(-.78,d),at(.78,d),3.115,.041,.047);
    }
  }
}

function familyDoor(parent,m){
  const track=group('Family apartment automatic entry');
  parent.add(track);
  const leaves=[-1,1].map(s=>{
    const object=group('Automatic entry leaf');
    box(object,m.bronze,0,doorY*.496,0,1.117,2.503,.083);
    for(const side of [-1,1]){
      box(object,m.wall,0,1.269,side*.05,1.002,2.305,.033);
      box(object,m.metal,.121*s,1.466,side*.071,.754,.064,.021).rotation.z=.212*s;
      box(object,m.bronze,-.266*s,.537,side*.070,.341,.107,.023);
    }
    const found=batch(object);
    found.position.z=doorD;
    track.add(found);
    return found;
  });
  const [x1,z1]=familyPlace([-halfDoor,doorD]),[x2,z2]=familyPlace([halfDoor,doorD]);
  const door={
    level:ringLevel,gap:{x1,z1,x2,z2,r:.09},
    near(point){const [u,d]=relative(family,point);return Math.abs(u)<1.7&&Math.abs(d-doorD)<2.15;},
    move(t){leaves.forEach((leaf,i)=>{leaf.position.x=(i?1:-1)*(.558+t*1.197);});}
  };
  door.move(0);
  return door;
}
function lacquer(name,color){
  return new THREE.MeshStandardMaterial({name,color,metalness:.06,roughness:.90,side:THREE.DoubleSide});
}
export function familyQuarters(root,palette,worldWall){
  const m={
    ...palette,pads:lacquer('Habitat upholstery',0x776667),cover:lacquer('Habitat wool',0x555d64)
  };
  const room=group('Level 13 family quarters shell and fittings');
  const wall=(a,b,c,d,r)=>worldWall(...familyPlace([a,b]),...familyPlace([c,d]),r);
  shell(room,m,wall);
  familyWindows(room,m,wall);
  coffers(room,m,wall);
  galley(room,m,wall);
  for(const s of [-1,1]){
    washroom(room,m,wall,s);
    bed(room,m,wall,s*(s<0?6.26:6.30),s<0?10.21:10.26,0,s<0);
    niches(room,m,wall,s);
    closet(room,m,wall,s*6.16,4.76,1.91,.693);
  }
  desk(room,m,wall,5.49,6.49,0,2.01,false);
  desk(room,m,wall,3.87,10.46,-Math.PI/2,2.26,true);
  chair(room,m,wall,2.82,10.52,Math.PI/2,.749);
  dining(room,m,wall);
  living(room,m,wall);
  const parent=group('Level 13 five-bay family apartment');
  parent.position.set(family.x,0,family.z);
  parent.rotation.y=family.angle;
  parent.add(batch(room));
  root.add(parent);
  return familyDoor(parent,m);
}
