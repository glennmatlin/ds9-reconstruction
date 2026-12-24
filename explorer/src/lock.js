import * as T from 'three';
import {box, group, put} from './parts.js';
import {letters} from './fronts.js';
import {ringLockLayout} from './ring-gates.js';

const length = 20;
const halfWidth = 2.4;
const headroom = 3.3;
const doorRadius = 1.16;
const doorCenter = 1.36;
const fullTurn = 2 * Math.PI;

function markedBox(g, material, name, ...dimensions) {
  const item = box(g, material, ...dimensions);
  item.name = name;
  return item;
}

function boxFace(g, m, tag, x, y, z, points) {
  const shape = new T.Shape(points.map(([a, b]) => new T.Vector2(a, b)));
  const item = put(g, new T.ShapeGeometry(shape), m, x, y, z);
  item.name = tag;
  return item;
}

function chamfered(w, h, fraction) {
  const a = w * 0.5;
  const b = h * 0.5;
  const c = fraction;
  return [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],
    [a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]];
}

function alongZ(g, m, name, start, end, x, width, depth) {
  const dy = end[0] - start[0];
  const dz = end[1] - start[1];
  const part = markedBox(g, m, name, x, (end[0]+start[0])/2, (end[1]+start[1])/2,
    depth, width, Math.hypot(dy, dz) + width * 0.45);
  part.rotation.x = -Math.atan2(dy, dz);
}


const {mounts,linerHalfCut,treadHalfDepth,treadRange}=ringLockLayout;

function runs(start,end,breaks){
  const parts=[];
  let from=start;
  for(const [a,b] of breaks.toSorted(([a],[b])=>a-b)){
    if(a>from)parts.push([from,Math.min(end,a)]);
    from=Math.max(from,b);
    if(from>=end)return parts;
  }
  if(from<end)parts.push([from,end]);
  return parts;
}
function sections(start,end,cut,opening){
  const breaks=mounts.map(({x})=>[x-cut,x+cut]);
  if(opening)breaks.push(opening);
  return runs(start,end,breaks);
}

function linedRuns(g,m,name,start,end,y,z,h,d,opening){
  for(const [a,b] of sections(start,end,linerHalfCut,opening)){
    markedBox(g,m,name,(a+b)/2,y,z,b-a,h,d);
  }
}

function floor(g,m,name,y,h,half){
  const row=(a,b,c,d)=>markedBox(g,m,name,(a+b)/2,y,(c+d)/2,b-a,h,d-c);
  for(const [a,b] of sections(0,length,treadHalfDepth))row(a,b,-half,half);
  for(const {x,side} of mounts){
    const [lo,hi]=side>0?treadRange:[-treadRange[1],-treadRange[0]];
    row(x-treadHalfDepth,x+treadHalfDepth,-half,lo);
    row(x-treadHalfDepth,x+treadHalfDepth,hi,half);
  }
}

function passage(g, m, wall, entrance) {
  floor(g,m.deck,'Passenger deck',-.095,.19,halfWidth);
  markedBox(g,m.charcoal,'Passage ceiling',length/2,headroom+0.07,0,length,0.14,2*halfWidth);
  floor(g,m.tile,'Central deck inset',-.016,.039,1.48);
  for (let i=1;i<16;i++) {
    if(mounts.some(({x})=>Math.abs(x-i*1.23)<treadHalfDepth+.02))continue;
    markedBox(g,m.ink,'Flush expansion seam',i*1.23,0.004,0,0.018,0.003,2.95);
  }
  for (const side of [-1,1]) {
    const z = v => side*v, opening=side>0?entrance:undefined;
    const wallRuns=(from,to,radius,offset)=>{
      for(const [a,b] of runs(from,to,opening?[opening]:[]))wall(a,z(offset),b,z(offset),radius);
    };
    linedRuns(g,m.wall,'Passenger passage sidewall',0,length,headroom/2,z(halfWidth+.06),headroom,.12,opening);
    wallRuns(0,length,0,halfWidth);
    linedRuns(g,m.charcoal,'Service plinth',.54,19.72,.24,z(2.33),.48,.15,opening);
    linedRuns(g,m.bronze,'Plinth upper lip',.54,19.72,.49,z(2.31),.072,.185,opening);
    linedRuns(g,m.dark??m.charcoal,'Side service rail',.54,19.72,1.22,z(2.347),.09,.134,opening);
    wallRuns(.54,19.72,.119,2.33);
    linedRuns(g,m.bronze,'Shoulder conduit bed',.54,19.72,2.56,z(2.29),.25,.26,opening);
    for(const [a,b] of sections(.54,19.72,linerHalfCut,opening)){
      const conduit=put(g,new T.CylinderGeometry(.047,.047,b-a,10),m.brass,(a+b)/2,2.54,z(2.136));
      conduit.rotation.z=Math.PI/2;
      conduit.name='Cast utility conduit';
    }
    linedRuns(g,m.amber,'Recessed side guidance light',.54,19.72,2.60,z(2.114),.025,.039,opening);
    markedBox(g,m.brass,'Inset walking border',10.01,0.003,z(1.49),19.9,0.007,0.036);

    for (let bay=0;bay<6;bay++) {
      const x = 1.92 + bay*3.16;
      if(mounts.some(gate=>Math.abs(x-gate.x)<1.76)||opening&&x+1.39>opening[0]&&x-1.39<opening[1])continue;
      boxFace(g,m.charcoal,'Chamfered service frame',x,1.62,z(2.391),chamfered(2.76,1.44,0.22));
      boxFace(g,bay%3===2?m.bronze:m.wall,'Molded service panel',x,1.63,z(2.386),
        chamfered(2.62,1.29,0.188));
      boxFace(g,m.rust,'Inset sloped panel field',x,1.64,z(2.376),
        [[-1.12,-0.42],[-0.89,-0.54],[0.56,-0.54],[1.13,-0.19],
          [1.13,0.33],[0.91,0.44],[-0.55,0.44],[-1.12,0.20]]);
      const inset = markedBox(g,m.bronze,'Pressed panel diagonal',x-0.15,1.66,z(2.353),1.72,0.039,0.052);
      inset.rotation.z=-0.2;
      if (bay%3===1) {
        boxFace(g,m.charcoal,'Vent cutout',x+0.56,1.89,z(2.341),chamfered(0.82,0.30,0.07));
        for(let slat=0;slat<7;slat++) {
          markedBox(g,m.metal,'Vent slat',x+0.26+slat*0.1,1.89,z(2.325),0.021,0.20,0.024);
        }
      } else {
        boxFace(g,m.charcoal,'Serial plate',x+0.66,1.87,z(2.341),chamfered(0.58,0.19,0.05));
        for(let i=0;i<3;i++) {
          markedBox(g,i===0?m.amber:m.metal,'Utility panel marker',x+0.48+i*0.15,1.87,z(2.329),
            0.065,0.038,0.02);
        }
      }
    }
  }

  for(let bay=0;bay<6;bay++) {
    const x=0.60+bay*3.16;
    for(const sign of [-1,1]) {
      if(sign>0&&entrance&&x+.17>entrance[0]&&x-.17<entrance[1])continue;
      const upright=markedBox(g,m.bronze,'Structural frame foot',x,1.24,sign*2.295,0.21,2.48,0.207);
      markedBox(g,m.rust,'Frame face inlay',x,1.27,sign*2.174,0.11,2.38,0.039);
      wall(x-0.11,upright.position.z,x+0.11,upright.position.z,0.144);
      alongZ(g,m.charcoal,'Slanted ceiling haunch',[2.38,sign*2.295],[3.195,sign*1.69],x,0.21,0.23);
      alongZ(g,m.bronze,'Shoulder line on ceiling haunch',[2.48,sign*2.30],[3.186,sign*1.80],x,0.048,0.248);
    }
    markedBox(g,m.charcoal,'Ceiling frame lintel',x,3.195,0,0.23,0.16,3.46);
    markedBox(g,m.metal,'Ceiling frame band',x,3.105,0,0.101,0.035,2.66);
    const lampX = x+1.44;
    if(mounts.some(gate=>Math.abs(lampX-gate.x)<1.24))continue;
    for(const side of [-1,1]) {
      markedBox(g,m.rust,'Ceiling tray',lampX,3.251,side*0.65,1.9,0.11,0.48);
      markedBox(g,m.luminous,'Frosted ceiling fixture',lampX,3.184,side*0.65,1.51,0.045,0.23);
      for(const end of [-1,1]) {
        markedBox(g,m.bronze,'Fixture end restraint',lampX+end*0.72,3.158,side*0.65,0.054,0.037,0.30);
      }
    }
  }
}

function disc(g,m,name,x,r,depth, y=doorCenter, z=0) {
  const geo=new T.CylinderGeometry(r,r,depth,64).rotateZ(Math.PI/2);
  const part=put(g,geo,m,x,y,z);
  part.name=name;
}

function ring(g,m,name,x,inner,outer,start=0,sweep=fullTurn) {
  const geo=new T.RingGeometry(inner,outer,64,1,start,sweep).rotateY(-Math.PI/2);
  const part=put(g,geo,m,x,doorCenter,0);
  part.name=name;
}

function radial(g,m,name,x,a,r1,r2,width,depth) {
  const point=r=>[doorCenter+r*Math.sin(a),r*Math.cos(a)];
  alongZ(g,m,name,point(r1),point(r2),x,width,depth);
}

export function pressureDoor(g,m,wall) {
  markedBox(g,m.charcoal,'Solid terminal bulkhead',20.11,headroom/2,0,0.22,headroom,2*halfWidth);

  const sheet = group('Terminal docking controls');
  sheet.rotation.y=-Math.PI/2;
  sheet.position.set(19.97,0,0);
  g.add(sheet);
  boxFace(sheet,m.bronze,'Chamfered pressure-lock bulkhead',0,1.52,0.01,chamfered(4.64,2.98,0.41));
  boxFace(sheet,m.charcoal,'Gunmetal seal recess',0,doorCenter+0.03,0.024,chamfered(3.57,2.68,0.48));
  boxFace(sheet,m.rust,'Oxide border around pressure-lock recess',0,doorCenter+0.03,0.028,chamfered(3.43,2.59,0.45));
  boxFace(sheet,m.charcoal,'Stepped shoulder cutout',0,doorCenter+0.03,0.031,chamfered(3.37,2.53,0.44));
  for(const sign of [-1,1]) {
    boxFace(sheet,m.metal,'Radiused side enclosure',sign*1.93,1.47,0.039,chamfered(0.43,2.06,0.12));
    boxFace(sheet,m.glassDark,'Closed airlock control cabinet',sign*1.94,1.62,0.046,chamfered(0.35,0.77,0.06));
    markedBox(sheet,m.red,'Pressure interlock indicator',sign*1.95,1.90,0.056,0.19,0.043,0.014);
    for(let row=0;row<5;row++) {
      markedBox(sheet,row===1?m.teal:m.amber,'Interlock panel status row',
        sign*1.95,1.74-row*0.053,0.056,row%3===0?0.087:0.136,0.011,0.012);
    }
    for(const y of [0.64,0.75,2.18,2.29]) {
      markedBox(sheet,m.charcoal,'Pressure frame retaining lug',sign*1.94,y,0.055,0.275,0.043,0.048);
    }
  }
  boxFace(sheet,m.charcoal,'Safety status panel',0,2.92,0.051,chamfered(1.94,0.37,0.10));
  boxFace(sheet,m.glassDark,'Safety annunciator lens',0,2.92,0.059,chamfered(1.86,0.30,0.08));
  letters(sheet,'DOCKING LOCK',m.trim,1.20,2.965,0.112,0.067);
  letters(sheet,'SEALED',m.amber,0.52,2.855,0.064,0.067);
  for(const side of [-1,1]) {
    markedBox(sheet,m.red,'Sealed annunciator marker',side*0.71,2.855,0.064,0.055,0.03,0.012);
  }

  // Technical Manual p. 55 gives the geared leaf diameter and depicts a
  // framed circular leaf with mixed glazing, radial braces and guide rollers.
  // Layout, wall clearances and exact hardware proportions are reconstructed.
  disc(g,m.charcoal,'Door pocket backing',19.86,1.279,0.093);
  disc(g,m.rust,'Single sealed pressure leaf, diameter 2.32 m',19.69,doorRadius,0.21);
  ring(g,m.bronze,'Machined exterior rim',19.578,1.083,doorRadius);
  ring(g,m.bronze,'Capture ring body',19.54,1.162,1.255);
  ring(g,m.charcoal,'Dark pressure gasket',19.531,1.137,1.163);
  ring(g,m.brass,'Retaining lip',19.525,1.222,1.25);
  ring(g,m.brass,'Brass inner rim',19.516,1.062,1.082);
  for(const [index,a] of [0.82,2.75,4.63].entries()) {
    ring(g,index===1?m.glassDark:m.brass,index===1?'Inset glazed inspection sector':'Burnished door sector',
      19.569,0.29,1.051,a+0.18,index===1?1.25:1.38);
    ring(g,m.bronze,'Arc seam at sector edge',19.565,0.984,1.009,a+0.19,index===1?1.22:1.33);
    radial(g,m.rust,'Splayed radial pressure-leaf arm',19.492,a,0.20,1.067,0.185,0.115);
    radial(g,m.bronze,'Chamfer strip on door arm',19.43,a-0.035,0.31,0.95,0.044,0.043);
  }
  disc(g,m.charcoal,'Drive hub housing',19.50,0.317,0.19);
  disc(g,m.bronze,'Drive hub cover',19.385,0.249,0.12);
  disc(g,m.rust,'Drive hub service socket',19.311,0.161,0.046);
  for(let index=0;index<24;index++) {
    const a = fullTurn*index/24+0.042;
    radial(g,index%3===0?m.metal:m.rust,'Geared rim tooth',19.49,a,1.157,1.254,0.048,0.087);
  }
  for(const [a, offset] of [[0.18,0.08],[2.86,0.08],[3.42,-0.09],[6.10,-0.09]]) {
    const y=doorCenter+1.33*Math.sin(a), z=1.33*Math.cos(a);
    radial(g,m.charcoal,'Guide roller bracket',19.62,a,1.230,1.49,0.20,0.19);
    disc(g,m.metal,'Door guide roller',19.515,0.105,0.146,y,z);
    disc(g,m.bronze,'Roller center',19.432,0.054,0.025,y,z);
    const y2=doorCenter+1.43*Math.sin(a+offset), z2=1.43*Math.cos(a+offset);
    disc(g,m.amber,'Roller mechanism marker',19.471,0.023,0.021,y2,z2);
  }

  wall(19.55,-halfWidth,19.55,halfWidth,0.32);
}

export function lock(m,wall,entrance) {
  const root = group('Public passenger lock');
  const corridor = group('Passenger passage');
  const seal = group('Sealed pressure lock');
  passage(corridor,m,wall,entrance);
  pressureDoor(seal,m,wall);
  root.add(corridor,seal);
  return root;
}
