import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry } from 'three';
import { batch, box, group, put, slab } from './parts.js';

function footprint(g,walls,name,x,z,w,d) {
  const unit=group(name);
  unit.position.set(x,0,z);
  g.add(unit);
  const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,r=.026;
  walls.push([a,c,b,c,r],[b,c,b,e,r],[b,e,a,e,r],[a,e,a,c,r]);
  return unit;
}

function blockOutline(w,d,c=.11) {
  const x=w/2,z=d/2;
  return [[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c],[-x,-z+c]];
}

function ledge(g,m,width,depth,y,h) {
  slab(g,m,blockOutline(width,depth),y,h);
}

function display(g,m,x,y,z,accent=m.teal) {
  const board=group('Recessed freight display');
  board.position.set(x,y,z);
  board.rotation.x=.23;
  g.add(board);
  box(board,m.charcoal,0,0,0,.692,.393,.095);
  box(board,m.metal,0,0,-.059,.639,.347,.028);
  box(board,m.glassDark,0,0,-.079,.542,.263,.023);
  for (const [i,w] of [.31,.39,.224,.345].entries()) {
    box(board,i===1?m.metal:accent,-.188+w/2,.082-i*.058,-.095,w,.017,.011);
  }
  box(board,m.amber,.218,-.084,-.096,.060,.023,.011);
}

function counter(g,m,walls,x,z,w,d,tone=m.rust) {
  const n=footprint(g,walls,'Cargo inspection desk',x,z,w,d);
  ledge(n,m.charcoal,w-.09,d-.072,.171,.342);
  ledge(n,tone,w-.112,d-.103,.504,.473);
  ledge(n,m.bronze,w,d,.813,.148);
  ledge(n,m.metal,w-.09,d-.074,.901,.060);
  box(n,m.charcoal,-w*.121,.609,-d*.451,w*.627,.238,.071);
  box(n,m.amber,-w*.119,.719,-d*.490,w*.539,.019,.018);
  box(n,m.charcoal,w*.229,1.014,d*.171,.374,.168,.287);
  display(n,m,w*.229,1.231,d*.174);
  return n;
}

function crate(g,m,x,y,z,w,d,h,tone) {
  box(g,tone,x,y+h/2,z,w,h,d);
  box(g,m.bronze,x,y+h-.040,z,w+.023,.080,d+.023);
  box(g,m.charcoal,x,y+.042,z,w+.017,.084,d+.024);
  box(g,m.charcoal,x,y+h*.53,z-d/2-.008,w*.61,.117,.020);
  box(g,m.trim,x+w*.123,y+h*.553,z-d/2-.021,w*.23,.031,.012);
}

function inspection(g,m,walls) {
  const desk=counter(g,m,walls,-7.56,1.063,3.56,1.48);
  box(desk,m.glassDark,-.676,.949,-.053,1.284,.036,.786);
  for (const z of [-.319,.219]) box(desk,m.bronze,-.673,.975,z,1.246,.026,.032);
  crate(desk,m,-.515,.979,.074,.591,.478,.431,m.wall);
  const unit=footprint(g,walls,'Raised transit scanner and roller bed',1.85,1.542,5.04,2.50);
  ledge(unit,m.charcoal,5.04,2.43,.166,.332);
  ledge(unit,m.rust,4.92,2.29,.483,.311);
  ledge(unit,m.bronze,4.97,2.40,.681,.115);
  box(unit,m.glassDark,0,.756,0,4.65,.044,1.82);
  for (let i=0;i<15;i++) {
    box(unit,m.metal,(i-7)*.291,.804,0,.069,.075,1.74);
  }
  for (const z of [-.965,.965]) {
    box(unit,m.charcoal,0,2.039,z,1.378,2.581,.39);
    box(unit,m.metal,0,1.965,z>0?z-.232:z+.232,1.205,2.236,.089);
    for (let i=0;i<5;i++) {
      box(unit,m.glassDark,-.014,1.23+i*.269,z>0?z-.285:z+.285,.922,.192,.049);
    }
    box(unit,m.bronze,0,3.242,z,1.490,.348,.512);
  }
  box(unit,m.charcoal,0,3.403,0,1.489,.331,2.347);
  box(unit,m.teal,0,3.226,0,1.192,.053,1.79);
  box(unit,m.bronze,-.758,3.375,0,.065,.236,2.111);
  crate(unit,m,.917,.842,.046,.882,1.23,.595,m.wall);
  const cleared=footprint(g,walls,'Cleared cargo cradle',8.23,1.948,3.82,1.98);
  ledge(cleared,m.charcoal,3.82,1.93,.106,.212);
  for (const x of [-1.042,.981]) crate(cleared,m,x,.214,0,1.405,1.29,.713,m.rust);
}

function shellMesh(g,m,rows) {
  const positions=rows.flat(2),indices=[];
  for (let row=1;row<rows.length;row++) for (let i=0;i<4;i++) {
    const a=(row-1)*4+i,b=(row-1)*4+(i+1)%4;
    indices.push(a,a+4,b,b,a+4,b+4);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  const shown=geo.toNonIndexed();
  shown.computeVertexNormals();
  put(g,shown,m);
}

function rectangle(w,d,y) {
  return [[-w/2,y,-d/2],[w/2,y,-d/2],[w/2,y,d/2],[-w/2,y,d/2]];
}

const stone=new IcosahedronGeometry(1,0);

function ore(g,m,x,y,z,s,i) {
  const chunk=put(g,stone,[m.charcoal,m.rust,m.wall][i%3],x,y,z);
  chunk.scale.set(.93*s,.66*s,s*.71);
  chunk.rotation.set(i*.39,i*.67,i*.29);
}

function hopper(g,m,walls,x,z,w,d,high) {
  const n=footprint(g,walls,'Angled ore sorting hopper',x,z,w+.22,d+.206);
  const top=high?2.81:1.60, lower=high?1.71:.64;
  shellMesh(n,m.rust,[
    rectangle(w*.50,d*.58,lower),rectangle(w,d,top-.177),
    rectangle(w,d,top),rectangle(w-.175,d-.133,top),
    rectangle(w*.52,d*.57,lower+.18),
  ]);
  box(n,m.charcoal,0,lower+.151,0,w*.52,.091,d*.57);
  for (const s of [-1,1]) {
    box(n,m.charcoal,s*w*.345,lower*.5,0,.263,lower,d*.69);
    box(n,m.bronze,s*w*.448,top-.075,0,.138,.169,d+.03);
    box(n,m.metal,0,top-.085,s*d*.469,w-.108,.151,.100);
  }
  for (let i=0;i<8;i++) {
    const a=(i%4-1.5)*w*.172,b=(Math.floor(i/4)-.5)*d*.43;
    ore(n,m,a,top-.363,b,.17+(i%3)*.071,i);
  }
  if (high) {
    const lip=box(n,m.bronze,0,lower-.098,-d*.189,w*.37,.119,d*.52);
    lip.rotation.x=.35;
    box(n,m.teal,0,top-.293,-d*.464,w*.20,.044,.025);
  }
}

function sorting(g,m,walls) {
  hopper(g,m,walls,-6.46,1.54,3.31,2.387,true);
  hopper(g,m,walls,-1.93,1.56,2.67,2.296,true);
  for (const [x,w] of [[2.08,2.21],[5.09,2.23],[8.19,2.48]]) hopper(g,m,walls,x,1.71,w,2.134,false);
  const controls=counter(g,m,walls,10.779,1.833,1.68,1.36,m.wall);
  box(controls,m.glassDark,-.37,1.019,0,.378,.099,.722);
}

const ingot=(()=>{
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute([
    ...rectangle(1,1,0).flat(),...rectangle(.78,.86,1).flat(),
  ],3));
  geo.setIndex([0,1,2,0,2,3,4,6,5,4,7,6,0,5,1,0,4,5,1,6,2,1,5,6,2,7,3,2,6,7,3,4,0,3,7,4]);
  const piece=geo.toNonIndexed();
  piece.computeVertexNormals();
  return piece;
})();

function pallet(g,m,walls,x,z,tone,rows) {
  const n=footprint(g,walls,'Finished ingot pallet',x,z,2.63,2.16);
  for (const u of [-.87,0,.87]) box(n,m.charcoal,u,.076,0,.301,.152,2.13);
  for (let i=0;i<6;i++) box(n,m.bronze,0,.181,(i-2.5)*.358,2.62,.075,.245);
  for (let row=0;row<rows;row++) {
    for (let i=0;i<5-row;i++) for (const s of [-1,1]) {
      const cast=put(n,ingot,tone,(i-(4-row)/2)*.446,.222+row*.242,s*.439);
      cast.scale.set(.431,.247,.811);
    }
  }
  for (const s of [-1,1]) {
    box(n,m.charcoal,s*.536,.232,-1.08,.099,.091,.034);
    box(n,m.trim,s*.535,.243,-1.101,.055,.028,.013);
  }
}

function pallets(g,m,walls) {
  pallet(g,m,walls,-8.04,1.314,m.brass,2);
  pallet(g,m,walls,-4.63,1.963,m.metal,3);
  pallet(g,m,walls,-.41,1.352,m.metal,2);
  pallet(g,m,walls,3.35,1.954,m.brass,3);
  pallet(g,m,walls,7.50,1.411,m.metal,2);
  const sample=counter(g,m,walls,10.32,2.011,1.95,1.51,m.wall);
  const casting=put(sample,ingot,m.brass,-.43,.931,-.201);
  casting.scale.set(.617,.237,.674);
}

const roller=new CylinderGeometry(.063,.063,.946,8,1,true).rotateX(Math.PI/2);

function conveyor(g,m,walls) {
  const x=.87,len=19.03;
  const shell=footprint(g,walls,'Twin loaded pylon conveyors',x,1.554,len,2.97);
  for (const [z,height] of [[-.784,.88],[.731,1.33]]) {
    box(shell,m.charcoal,0,.233,z,len,.464,1.215);
    box(shell,m.rust,0,height-.228,z,len-.142,.416,1.214);
    box(shell,m.glassDark,0,height-.062,z,len-.16,.165,.998);
    for (const s of [-1,1]) {
      box(shell,m.bronze,0,height+.011,z+s*.524,len-.029,.218,.123);
      box(shell,m.amber,0,height+.132,z+s*.564,len-.179,.027,.039);
    }
    for (let i=0;i<28;i++) put(shell,roller,m.metal,(i-13.5)*.656,height+.087,z);
    for (const a of [-7.26,-3.01,1.43,6.02]) {
      crate(shell,m,a,height+.151,z,.89,.735,.504,a<0?m.wall:m.rust);
    }
  }
  for (const x of [-8.68,8.86]) {
    for (const z of [-1.28,1.38]) {
      box(shell,m.charcoal,x,1.534,z,.323,3.068,.223);
      box(shell,m.bronze,x,1.745,z-.068,.231,2.594,.194);
    }
    box(shell,m.charcoal,x,3.169,.06,.503,.298,2.82);
    box(shell,m.teal,x,2.988,.06,.065,.045,2.45);
  }
}

function shelves(g,m,walls,x,z,width) {
  const d=1.36,n=footprint(g,walls,'Pylon maintenance spares rack',x,z,width+.09,d+.083);
  box(n,m.charcoal,0,1.521,.608,width,3.042,.131);
  const step=width/4;
  for (let i=0;i<=4;i++) box(n,m.bronze,(i-2)*step,1.486,0,.083,2.972,d);
  for (const y of [.199,.939,1.665,2.393,2.987]) box(n,m.metal,0,y,0,width,.078,d);
  for (let j=0;j<4;j++) for (let i=0;i<4;i++) {
    if ((i+j*2)%5===3) continue;
    const a=(i-1.5)*step;
    const y=[.239,.979,1.706,2.434][j];
    const w=step-.261,h=.29+(j+i)%3*.072;
    box(n,(i+j)%3===2?m.rust:m.wall,a,y+h/2,.074,w,h,.823);
    box(n,m.bronze,a,y+h-.042,.074,w+.020,.084,.844);
    box(n,m.charcoal,a,y+h*.57,-.350,w*.446,.077,.033);
  }
  box(n,m.teal,0,2.912,-.705,width-.18,.041,.026);
}

function spares(g,m,walls) {
  shelves(g,m,walls,-7.11,2.443,5.74);
  shelves(g,m,walls,-.833,2.44,5.81);
  shelves(g,m,walls,6.21,2.433,5.61);
  for (const x of [-5.64,3.82]) {
    const bench=counter(g,m,walls,x,.664,3.04,1.22,m.wall);
    for (let i=0;i<5;i++) box(bench,i%2?m.metal:m.charcoal,-.95+i*.165,.947,-.16,.085,.036,.473-i*.045);
  }
}

const rooms = {
  inspection:{name:'Transited cargo inspection',build:inspection,views:[
    {name:'Cargo inspection desk',point:[-7.22,-1.04],target:[-7.85,1.19],pitch:-.14},
    {name:'Transited cargo scanner',point:[5.21,-2.19],target:[2.41,1.44],pitch:.072},
  ]},
  sorting:{name:'Ore sorting deck',build:sorting,views:[
    {name:'Ore intake hoppers',point:[-8.32,-2.28],target:[-5.28,1.56],pitch:.10},
    {name:'Ore sorting bins',point:[4.88,-1.09],target:[5.51,1.21],pitch:-.135},
  ]},
  pallets:{name:'Refined materials pallets',build:pallets,views:[
    {name:'Stacked refined ingots',point:[-6.81,-1.09],target:[-5.21,1.79],pitch:-.18},
    {name:'Ingot pallets and sample counter',point:[8.42,-1.10],target:[9.92,1.81],pitch:-.247},
  ]},
  conveyor:{name:'Side conveyor deck',build:conveyor,views:[
    {name:'Twin material conveyors',point:[-6.58,-1.12],target:[-3.94,.81],pitch:-.14},
    {name:'Conveyor transfer head',point:[7.91,-2.36],target:[9.73,2.93],pitch:.078},
  ]},
  spares:{name:'Pylon maintenance spares',build:spares,views:[
    {name:'Maintenance spares rack',point:[-7.38,-1.12],target:[-7.11,2.29],pitch:.03},
    {name:'Maintenance parts bench',point:[4.79,-1.12],target:[3.30,.702],pitch:-.309},
  ]},
};

export function bladeCargoRoute(kind) {
  const views=rooms[kind].views.map(view=>({...view,point:[...view.point],target:[...view.target]}));
  const path=[[-4.4,-1.4],[-9.91,-1.49],views[0].point,[-1.12,-1.37],views[1].point,
    [10.64,-1.52],[10.67,-2.28],[-4.4,-2.28],[-4.4,-1.4]];
  return {path,views};
}

export function bladeCargo(m,kind) {
  const room=rooms[kind],g=group(room.name),walls=[];
  room.build(g,m,walls);
  return {mesh:batch(g),walls,...bladeCargoRoute(kind)};
}
