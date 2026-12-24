import * as T from 'three';
import {group,put,box} from './parts.js';
import {stripe,face,placard} from './promenade-parts.js';

const fabric=(name,color)=>new T.MeshStandardMaterial({name,color,roughness:.84,side:T.DoubleSide});
const wine=fabric('Madder cloth',0x712239);
const gold=fabric('Saffron cloth',0xba6d27);
const leaves=[fabric('Jade leaves',0x215d38),fabric('Lime leaves',0x6d9036),fabric('Sage leaves',0x568467)];
const indigo=fabric('Observation wall',0x18273d);

function canopy(g,m,x,index){
  const frame=group('Merchant shade');g.add(frame);frame.position.x=x;
  const count=11,width=3.876/count;
  for(let i=0;i<count;i++){
    const cloth=(index+i)%2===0?wine:gold;
    const u=(i-5)*width;
    box(frame,cloth,u,2.627,.235,width-.003,.046,2.066).rotation.x=-.204;
    face(frame,cloth,[[u-width/2,2.444],[u+width/2,2.444],[u+width/2,2.32],
      [u+.081,2.247],[u-.081,2.247],[u-width/2,2.32]],-.779,.031);
    box(frame,m.cream,u,2.31,-.79,width*.72,.023,.012);
  }
  for(const s of [-1,1]){
    const x=1.965*s;
    box(frame,m.bronze,x,2.794,.193,.059,.109,2.106).rotation.x=-.353;
    box(frame,m.brass,x,2.486,-.784,.108,.21,.127);
  }
  box(frame,m.brass,0,2.441,-.781,4.03,.057,.085);
  box(frame,m.luminous,0,2.438,-.499,3.36,.024,.109);
}

function arbor(g,m,x,index){
  const b=group('Hanging plants');g.add(b);b.position.set(x,0,-1.51);
  box(b,m.bronze,0,3.66,0,4.1,.297,.478);
  for(const y of [3.533,3.727])box(b,m.brass,0,y,0,4.152,.043,.545);
  for(const s of [-1,1])box(b,m.metal,s*1.732,5.11,0,.067,3.04,.067);
  for(let i=0;i<21;i++){
    const u=(i-10)*.187;
    const turn=2.39996*i+index;
    const length=.276+.666*(1+Math.cos(1.412*i))*.5;
    const stem=group('Stem');b.add(stem);
    stem.position.set(u,3.787,Math.sin(turn)*.11);
    stem.rotation.y=turn;
    const path=new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(.073,.176,.28),new T.Vector3(.148,-.17,.46),new T.Vector3(.257,-length,.53)]);
    put(stem,new T.TubeGeometry(path,7,.012,4),leaves[0]);
    for(let k=0;k<7;k++){
      const p=path.getPoint(.151+.136*k);
      const leaf=put(stem,new T.SphereGeometry(1,6,4),leaves[(i+k)%3],p.x+(k%2?.064:-.064),p.y,p.z);
      leaf.scale.set(.073,.177,.026);
      leaf.rotation.z=(k%2?1:-1)*(.91-.062*k);
      leaf.rotation.x=turn*.236;
    }
  }
}

function chart(g,m,x){
  const b=group('Station medallion');
  b.position.set(x,1.284,1.272);b.rotation.y=Math.PI;g.add(b);
  box(b,indigo,0,0,0,3.15,2.10,.11);
  for(const [r,w,metal] of [[.84,.014,m.cream],[.738,.041,m.brass],[.378,.031,m.brass],[.149,.062,m.metal],[.073,.073,m.teal]])
    put(b,new T.RingGeometry(r-w,r,72),metal,0,0,.076);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    stripe(b,m.brass,0,0,Math.sin(a)*.71,Math.cos(a)*.71,.087,.062);
    const arm=group('Pylon');arm.rotation.z=a;b.add(arm);
    face(arm,m.cream,[[-.102,.704],[-.036,.566],[0,.367],[.028,.578],[.087,.714]],.094,.023);
  }
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24;
    box(b,i%4?m.bronze:m.teal,.906*Math.cos(a),.906*Math.sin(a),.085,i%4?.061:.122,.017,.015).rotation.z=a;
  }
  for(const q of [-1,1])for(let j=0;j<6;j++)box(b,j===1?m.teal:m.brass,q*(1.21+.023*j),.48-.186*j,.086,.291-j*.028,.057,.024);
}

export function hallFeatures(g,m,h){
  const garden=h.bearing===72,exchange=h.bearing===288;
  for(const s of [-1,1]){
    if(garden)arbor(g,m,4.239*s,s);
    else if(exchange)canopy(g,m,4.842*s,s);
    else chart(g,m,4.87*s);
    const x=s*(h.half-.48);
    for(const d of [0,.15])box(g,d?m.ink:m.brass,x-s*d,.004,-1.135,.06,.009,5.04);
    box(g,m.ink,s*(h.half+h.stairs)*.5,.003,-4.345,h.half-h.stairs,.008,.109);
  }
  // The exit sign faces a visitor walking down from the landing.
  const toStreet=group('Exit sign');g.add(toStreet);
  toStreet.position.set(0,0,h.entry+.264);
  placard(toStreet,m,'PROMENADE',3.09,5.547,.024);
  box(toStreet,m.bronze,0,5.554,-.017,h.half*2,.26,.143);
}
