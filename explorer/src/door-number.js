import {BufferGeometry,Float32BufferAttribute} from 'three';
import {put} from './parts.js';

// Read from the passage looking along local +Z. Each address is physical
// lettering in both the web scene and the exported model.
const marks=['012345','12','01643','01623','5612','05623','056432','012','0123456','012356'];
const strokes=[
  [0,.5,.51,.083],[.25,.25,.082,.45],[.25,-.25,.082,.45],[0,-.5,.51,.083],
  [-.25,-.25,.082,.45],[-.25,.25,.082,.45],[0,0,.51,.083]
];
export function addAddress(g,m,address){
  const vertices=[];
  const label=address.split(' ').at(-1);
  for(const [index,letter] of [...label].entries()){
    const segments=letter==='-'?'6':marks[Number(letter)];
    for(const segment of segments){
      const [cx,y,w,h]=strokes[segment],x=cx+(index-(label.length-1)/2)*.805;
      const coords=(u,v)=>[-.206*u,2.927+v*.206,-.039];
      const a=coords(x-w/2,y-h/2),b=coords(x+w/2,y-h/2),c=coords(x+w/2,y+h/2),d=coords(x-w/2,y+h/2);
      vertices.push(...a,...b,...c,...a,...c,...d);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.computeVertexNormals();
  geo.setIndex(Array.from({length:vertices.length/3},(_,i)=>i));
  geo.computeBoundingSphere();
  put(g,geo,m.amber).name='Door '+label;
}
