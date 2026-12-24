import {CylinderGeometry} from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {panel,placard,strut} from './promenade-parts.js';
import {westShop,westShopPoint} from './west-shop-plan.js';

function partition(room,m,wall,a,b,height){
  wall(...a,...b,.13);
  strut(room,m.wall,a,b,height/2,height,.148);
  strut(room,m.charcoal,a,b,.15,.30,.203);
  strut(room,m.bronze,a,b,2.835,.256,.185);
}

function entrance(room,m,wall){
  const [a,b]=westShop.front;
  const [facade,width]=panel(room,'West shop entrance',a,b);
  const half=westShop.portal.width/2,eave=3.38,head=westShop.portal.height;
  const wing=width/2-half;
  for(const side of [-1,1]){
    const x=side*(half+wing/2);
    wall(...westShopPoint(side*half,0),...(side<0?a:b),.105);
    box(facade,m.wall,x,eave/2,-.058,wing,eave,.162);
    box(facade,m.charcoal,x,.155,.033,wing,.31,.070);
    box(facade,m.bronze,side*(half+.066),head/2,-.027,.132,head,.273);
    box(facade,m.amber,side*(half+.057),1.92,.115,.039,.57,.023);
    box(facade,m.rust,x,1.54,.042,wing-.19,1.984,.095);
    box(facade,m.metal,x,1.69,.096,wing-.36,.342,.042);
  }
  box(facade,m.bronze,0,(eave+head)/2,-.016,width,eave-head,.25);
  box(facade,m.metal,0,2.596,.123,westShop.portal.width+.128,.032,.078);
  placard(facade,m,'WEST SHOP',2.21,3.034,.122,m.amber);
}

function fittings(room,m,wall){
  // The circle and quadrilateral establish the footprints. Heights and
  // construction of the two freestanding fixtures are inferred.
  const {counter,round}=westShop;
  const [x,z]=round.point;
  put(room,new CylinderGeometry(round.radius,round.radius,.082,32),m.bronze,x,.862,z);
  put(room,new CylinderGeometry(.43,.57,.821,24),m.charcoal,x,.4105,z);
  wall(x,z,x,z,round.radius);
  slab(room,m.wall,counter,.443,.886);
  slab(room,m.metal,counter,.932,.092);
  for(let i=0;i<counter.length;i++)wall(...counter[i],...counter[(i+1)%counter.length],.015);
}

export function buildWestShop(m,wall){
  const room=group(westShop.name);
  const {outline,height}=westShop;
  slab(room,m.deck,outline,-.09,.18);
  slab(room,m.charcoal,outline,height+.072,.144);
  for(let i=1;i<outline.length;i++)partition(room,m,wall,outline[i],outline[(i+1)%outline.length],height);
  entrance(room,m,wall);
  fittings(room,m,wall);
  return batch(room);
}
