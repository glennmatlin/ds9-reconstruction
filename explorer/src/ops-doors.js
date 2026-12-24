import {CircleGeometry} from 'three';
import {batch,box,group,put} from './parts.js';
import {face} from './promenade-parts.js';

const crown=q=>2.812-.162*q*q;
const fanTop=q=>crown(q)-.087;

export function opsLeaf(leaf,m,side){
  const panel=group('Ops fan door');
  box(panel,m.charcoal,0,1.41,0,1,2.82,.066);
  const across=q=>side*(q-.5);
  const inlay=(material,outline,z,depth)=>face(panel,material,
    outline.map(([q,y])=>[across(q),y]),z,depth);
  const arc=(width,height)=>Array.from({length:9},(_,i)=>{
    const q=i*width/8;
    return [q,height(q)];
  });

  // The closed view in Dramatis Personae shows the ribs narrowing toward
  // the center seam beneath a shallow arch. The shot does not set depth.
  inlay(m.bronze,[[0,.008],[.997,.008],...arc(.997,crown).reverse()],.032,.006);
  inlay(m.brass,[...arc(.987,crown),...arc(.987,q=>crown(q)-.034).reverse()],.038,.007);
  inlay(m.charcoal,[
    [.01,.57],[.115,.52],[.88,fanTop(.88)],...arc(.88,fanTop).reverse(),[.01,2.45]
  ],.037,.009);
  inlay(m.metal,[
    [.012,.65],[.031,.65],[.112,2.30],[.197,2.64],[.075,2.719],[.012,2.699]
  ],.046,.006);
  for(const q of [.088,.176,.321,.495,.675,.864]){
    const foot=.026+.099*q,base=.56+.07*q,top=fanTop(q)+.01;
    inlay(m.brass,[[foot-.008,base],[foot+.008,base],[q+.01,top],[q-.01,top]],.046,.015);
  }
  const pin=new CircleGeometry(.009,6);
  for(let row=0;row<13;row++){
    const y=.24+row*.181;
    const insetEdge=.115+(y-.52)*(.88-.115)/(fanTop(.88)-.52);
    for(const q of [.63,.73,.83,.93]){
      if(q>insetEdge+.041&&y<crown(q)-.08)put(panel,pin,m.rust,across(q),y,.039);
    }
  }
  leaf.add(batch(panel));
}

export function opsHeader(root,m){
  const lintel=group('Ops curved lintel');
  const arch=x=>2.877-.164*Math.min(1,x*x);
  const sweep=Array.from({length:17},(_,i)=>{
    const x=(i-8)*.125;
    return [x,arch(x)];
  });
  face(lintel,m.charcoal,[
    [-1.94,2.713],...sweep,[1.94,2.713],[1.94,3.39],[-1.94,3.39]
  ],.02,.088);
  face(lintel,m.bronze,[
    [-1.91,2.733],...sweep.map(([x,y])=>[x,y+.017]),[1.91,2.733],
    [1.91,2.827],...sweep.toReversed().map(([x,y])=>[x,y+.107]),[-1.91,2.827]
  ],.108,.029);
  root.add(batch(lintel));
}
