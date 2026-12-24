import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {locate} from './ring-layout.js';
import {vessel} from './consumable-vessels.js';

function facet(w,d,c=.14){
  const x=w/2,z=d/2;
  return [[-x,-z+c],[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c]];
}

function align(mesh,axis){
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
}

function tube(g,m,a,b,r,ends=r,sides=10){
  const p=new T.Vector3(...a),axis=new T.Vector3(...b).sub(p);
  align(put(g,new T.CylinderGeometry(ends,r,axis.length(),sides),m,...p.addScaledVector(axis,.5)),axis);
}

function strut(g,m,a,b,w,d){
  const p=new T.Vector3(...a),axis=new T.Vector3(...b).sub(p);
  align(box(g,m,...p.addScaledVector(axis,.5),w,axis.length(),d),axis);
}

function ring(g,m,x,y,z,r,w){
  put(g,new T.TorusGeometry(r,w,5,16),m,x,y,z);
}

function outlined(walls,shape,pose,r=.028){
  const points=shape.map(p=>locate(pose,...p));
  points.forEach((p,i)=>walls.push([...p,...points[(i+1)%points.length],r]));
}

function bank(root,walls,m,name,pose,w,d){
  const g=group(name);
  g.position.set(pose.x,0,pose.z);
  g.rotation.y=pose.angle;
  root.add(g);
  const plinth=facet(w,d,.18);
  slab(g,m.charcoal,plinth,.085,.17);
  slab(g,m.bronze,facet(w-.10,d-.10,.148),.216,.092);
  outlined(walls,plinth,pose);
  return g;
}

function display(g,m,x,y,z,w,h,tone,sections=5){
  box(g,m.charcoal,x,y,z,w+.09,h+.10,.118);
  box(g,m.bronze,x,y,z+.061,w+.014,h+.023,.034);
  box(g,m.glassDark,x,y,z+.083,w-.038,h-.028,.019);
  for(let i=0;i<sections;i++){
    const px=x+((i+.5)/sections-.5)*(w-.09);
    const bar=.29+(i%4)*.082;
    box(g,i===sections-1?m.amber:tone,px,y+.020,z+.096,w*.64/sections,h*bar,.012);
    box(g,m.trim,px,y-h*.282,z+.095,w*.58/sections,.019,.011);
  }
}

function controls(g,m,tone,mode){
  slab(g,m.charcoal,facet(3.44,1.07),.612,.70);
  slab(g,m.bronze,facet(3.74,1.21,.14),1.018,.166);
  slab(g,m.metal,facet(3.64,1.06,.128),1.128,.060);
  const w=mode===2?1.73:1.14;
  for(const x of mode===2?[0]:[-1.05,1.05]){
    box(g,m.charcoal,x,1.363,-.246,w+.09,.488,.342);
    display(g,m,x,1.42,-.045,w,.287,tone,mode===0?5:7);
  }
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.423;
    box(g,i===7?m.amber:tone,x,1.164,.261,.245,.026,.097);
    box(g,m.charcoal,x,.737,.546,.299,.064,.047);
  }
}

function optics(g,m,tone){
  for(const x of [-1.10,1.10]){
    box(g,m.charcoal,x,1.027,-.20,1.58,1.52,1.31);
    box(g,m.bronze,x,1.758,-.20,1.68,.213,1.43);
    tube(g,m.metal,[x,1.82,-.22],[x,1.82,.49],.632,.693);
    ring(g,m.bronze,x,1.82,.507,.589,.056);
    tube(g,m.glassDark,[x,1.82,.52],[x,1.82,.577],.503);
    ring(g,tone,x,1.82,.583,.344,.019);
    tube(g,m.trim,[x,1.82,.579],[x,1.82,.618],.149);
    display(g,m,x,.843,.501,.923,.267,tone);
  }
  for(const y of [2.51,2.70]){
    box(g,m.charcoal,0,y,-.629,4.05,.133,.248);
    box(g,m.bronze,0,y,-.488,3.88,.056,.065);
  }
  for(const x of [-1.85,1.85])box(g,m.metal,x,1.488,-.628,.25,2.47,.26);
}

function racks(g,m,tone,count,drawers){
  const pitch=4.02/count,w=pitch-.082;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*pitch;
    box(g,m.charcoal,x,1.508,-.17,w,2.487,1.40);
    box(g,m.bronze,x,1.62,.561,w-.046,2.20,.114);
    const rows=drawers?4:5;
    for(let j=0;j<rows;j++){
      const y=.643+j*(drawers?.46:.395);
      box(g,drawers?m.wall:m.glassDark,x,y,.636,w-.206,drawers?.339:.304,.067);
      if(drawers){
        box(g,m.metal,x,y+.07,.704,w*.46,.068,.083);
        box(g,tone,x-w*.301,y-.031,.675,.057,.078,.025);
      }else{
        for(let k=0;k<3;k++)box(g,(i+j+k)%5===0?m.amber:tone,x+(k-1)*w*.218,y,.675,w*.154,.031,.028);
        box(g,m.bronze,x,y-.101,.678,w-.253,.039,.039);
      }
    }
    box(g,m.metal,x,2.76,-.174,w, .105,1.40);
  }
}

function benches(g,m,tone,variant){
  const left=variant===1?-1.29:-1.08,right=variant===1?1.29:1.08;
  for(const x of [left,right]){
    box(g,m.charcoal,x,.628,-.27,1.30,.750,1.30);
    box(g,m.bronze,x,.760,.406,1.10,.325,.105);
  }
  slab(g,m.bronze,facet(4.08,1.80,.20),1.045,.151);
  slab(g,m.metal,facet(3.98,1.68,.20),1.163,.087);
  const x=variant===1?-.70:-.98;
  display(g,m,x,1.795,-.278,1.64,.553,tone);
  box(g,m.charcoal,x,1.330,-.361,1.42,.258,.548);
  if(variant===1){
    box(g,m.bronze,.987,1.328,-.093,1.40,.251,1.282);
    for(const u of [.406,1.57]){
      box(g,m.metal,u,2.025,-.152,.131,1.215,1.147);
      box(g,m.glassDark,u,1.944,.473,.086,.714,.060);
    }
    box(g,m.charcoal,.986,2.647,-.142,1.40,.183,1.219);
    box(g,tone,.986,2.56,-.122,1.07,.032,.035);
    for(const u of [.734,1.231])tube(g,m.wall,[u,1.44,-.097],[u,1.66,-.097],.167,.132);
  }else{
    for(let i=0;i<5;i++){
      const u=.28+i*.255,d=variant===2?.963:.697;
      box(g,i%2?m.wall:m.charcoal,u,1.292,-.064,.193,.169,d);
      box(g,m.bronze,u,1.388,.174,.142,.041,d*.58);
    }
    tube(g,tone,[.17,1.51,-.503],[1.85,1.51,-.503],.034);
  }
}

function structure(g,m,tone){
  for(const s of [-1,1]){
    box(g,m.charcoal,s*1.604,1.375,-.411,.359,2.22,.468);
    box(g,m.bronze,s*1.604,2.506,-.408,.511,.221,.643);
    box(g,m.metal,s*1.609,1.034,.231,.607,1.55,.246);
    strut(g,m.bronze,[s*1.674,.433,-.163],[s*1.122,1.621,.761],.146,.129);
  }
  box(g,m.charcoal,0,2.622,-.427,3.55,.293,.555);
  box(g,tone,0,2.531,-.18,3.377,.036,.049);
  for(const x of [-1.14,0,1.14]){
    tube(g,m.metal,[x,1.07,-.437],[x,2.49,-.437],.113);
    box(g,m.bronze,x,1.174,-.443,.542,.149,.386);
  }
  slab(g,m.metal,facet(3.958,1.16,.21),.832,.219);
}

function liquids(g,m,tone,variant){
  const count=variant===2?3:2;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*(count===3?1.237:1.764),h=variant===1?.518:.83;
    const y=variant===1?.957:1.426;
    box(g,m.charcoal,x,.518,-.17,count===3?1.12:1.55,.500,1.68);
    tube(g,m.metal,[x,.75,-.22],[x,variant===1?1.20:2.19,-.22],h*.95,h*.80);
    tube(g,m.bronze,[x,y,-.59],[x,y,.48],h*.71,h*.75);
    tube(g,m.charcoal,[x,y,.470],[x,y,.59],h*.68);
    ring(g,variant===2?m.trim:tone,x,y,.598,h*.435,.031);
    tube(g,m.bronze,[x,y,.588],[x,y,.683],h*.23);
    for(const u of [-1,1])tube(g,m.metal,[x+u*.31,variant===1?1.12:2.16,-.20],
      [x+u*.31,2.63,-.527],.073);
  }
  tube(g,m.bronze,[-1.916,2.62,-.527],[1.916,2.62,-.527],.117);
  tube(g,tone,[-1.893,2.61,-.230],[1.893,2.61,-.230],.039);
  for(const x of [-1.8,1.8])box(g,m.charcoal,x,2.610,-.523,.159,.293,.711);
}

function airworks(g,m,tone,variant){
  const pairs=variant===0?[-1.02,1.02]:[-1.35,0,1.35];
  const width=variant===0?1.80:1.217,r=variant===0?.634:.43;
  for(const x of pairs){
    box(g,m.charcoal,x,1.57,-.18,width,2.59,1.56);
    box(g,m.bronze,x,1.54,.641,width-.05,2.33,.122);
    box(g,m.glassDark,x,1.535,.721,width-.262,1.479,.067);
    ring(g,m.metal,x,1.55,.748,r,.052);
    if(variant===2){
      for(let j=0;j<7;j++)box(g,j===3?tone:m.metal,x,1.55+(j-3)*.111,.752,
        2*Math.sqrt(r*r-((j-3)*.111)**2),.040,.075);
    }else{
      for(let j=0;j<7;j++){
        const t=j*2*Math.PI/7;
        box(g,m.bronze,x+Math.cos(t)*r*.44,1.55+Math.sin(t)*r*.44,.750,
          r*.71,.088,.054).rotation.z=t+.28;
      }
      tube(g,tone,[x,1.55,.739],[x,1.55,.812],r*.217);
    }
    box(g,m.charcoal,x,2.446,.738,width*.686,.22,.127);
    box(g,tone,x,2.447,.810,width*.325,.031,.020);
  }
}

function chemistry(g,m,tone,variant){
  const count=variant===0?4:3,width=variant===0?.73:.94;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*(width+.141),y=1.45+(i%2)*.181;
    box(g,m.charcoal,x,.575,-.142,width,.630,1.58);
    tube(g,m.bronze,[x,.89,-.128],[x,1.126,-.128],width*.38);
    tube(g,m.glassDark,[x,1.112,-.128],[x,y+.532,-.128],width*.335);
    tube(g,m.metal,[x,y+.458,-.128],[x,y+.625,-.128],width*.395);
    for(const h of [1.117,1.34,y+.338])tube(g,tone,[x,h,-.128],[x,h+.031,-.128],width*.345);
    tube(g,m.metal,[x,y+.625,-.128],[x,2.601,-.481],.063);
    display(g,m,x,.679,.670,width*.749,.197,tone,3);
  }
  tube(g,m.bronze,[-1.92,2.601,-.481],[1.92,2.601,-.481],.107);
  box(g,m.charcoal,0,2.651,-.659,4.02,.261,.440);
}

function cases(g,m,tone){
  for(const x of [-1.30,0,1.30]){
    box(g,m.charcoal,x,.383,-.16,1.191,.241,1.646);
    box(g,m.wall,x,.844,-.16,1.12,.822,1.47);
    box(g,m.bronze,x,1.286,-.165,1.163,.162,1.56);
    box(g,m.ink,x,.923,.599,.704,.351,.049);
    box(g,tone,x,.996,.629,.279,.045,.017);
    if(x!==1.30){
      box(g,m.charcoal,x,1.701,-.244,1.11,.701,1.393);
      box(g,m.bronze,x,2.075,-.242,1.16,.144,1.466);
      box(g,m.metal,x,1.731,.47,.442,.10,.153);
    }
  }
}

const layouts={
  18:['Optical translation',optics,0,'teal'],
  19:['Data archives',racks,4,'teal'],
  20:['Diagnostics',benches,0,'teal'],
  21:['Power conditioning',racks,3,'amber'],
  22:['Structural shop',structure,0,'amber'],
  23:['Stores',cases,0,'amber'],
  24:['Air chemistry',chemistry,0,'teal'],
  25:['Low-g lab prep',benches,1,'teal'],
  26:['Fresh-water pumps',liquids,1,'teal'],
  27:['Recycling',chemistry,1,'amber'],
  28:['Maintenance',benches,2,'amber'],
  29:['Feed control',racks,5,'amber'],
  30:['Air handlers',airworks,0,'teal'],
  31:['Tank monitoring',racks,6,'teal'],
  32:['Mixing and transfer',liquids,0,'amber'],
  33:['Circulation',airworks,1,'amber'],
  34:['Maintenance',racks,3,'teal',true],
  35:['Filters',liquids,2,'teal'],
  36:['Airflow metering',airworks,2,'teal'],
};
export const shaftRoles=Object.freeze(Object.fromEntries(Object.entries(layouts).map(([n,[name]])=>[n,name])));

const reserveTemplates=new WeakMap();
const workPose={x:-3.93,z:4.99,angle:Math.PI/2};
const consolePose={x:.02,z:6.83,angle:Math.PI};
const reservePoses=[3.20,5.48].map(z=>({x:3.93,z,angle:Math.PI/2}));

export function shaftMachinery(m,n){
  if(!Object.hasOwn(layouts,n))throw new RangeError('Unknown south machinery deck '+n);
  const [name,fit,variant,tone,drawers]=layouts[n];
  const g=group(name),walls=[];
  const equipment=bank(g,walls,m,name+' equipment',workPose,4.50,2.42);
  fit(equipment,m,m[tone],variant,drawers);
  const console=bank(g,walls,m,'Deck control bench',consolePose,3.90,1.40);
  controls(console,m,m[tone],n%3);

  if(!reserveTemplates.has(m))reserveTemplates.set(m,vessel(m,'air'));
  const reserve=reserveTemplates.get(m);
  for(const pose of reservePoses){
    const bottle=reserve.mesh.clone();
    bottle.position.set(pose.x,0,pose.z);
    bottle.rotation.y=pose.angle;
    g.add(bottle);
    for(const [x,z,u,d,r] of reserve.walls)walls.push([...locate(pose,x,z),...locate(pose,u,d),r]);
  }

  return {mesh:batch(g),walls,...machineryRoute(n)};
}

export function machineryRoute(n){
  const name=shaftRoles[n];
  const views=[
    {name,point:[-1.68,3.88],target:[workPose.x,workPose.z],pitch:-.049},
    {name:'Deck controls',point:[0,5.02],target:[consolePose.x,consolePose.z],pitch:-.119},
    {name:'Air reserves',point:[1.46,4.31],target:[3.93,3.20],pitch:-.226},
  ];
  const front=[0,1.22];
  const path=[front,[-.60,2.42],...views.map(v=>v.point),[1.12,2.31],front];
  return {path,views};
}
