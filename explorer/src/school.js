import * as T from 'three';
import {box,group,put} from './parts.js';
import {schoolDesk} from './school-desk.js';
import {panel,face,stripe} from './promenade-parts.js';

const slate=new T.MeshStandardMaterial({name:'School slate blue',color:0x466383,roughness:.84});
const warm=new T.MeshStandardMaterial({name:'Parchment arch',color:0xb19972,roughness:.63});
const azure=new T.MeshBasicMaterial({name:'Star chart blue',color:0x86cafa});
const sea=new T.MeshBasicMaterial({name:'Star chart teal',color:0xa0f2cf});
function chart(g,m,x,y,z,angle,k){
  const board=group('Teaching chart');board.position.set(x,y,z);board.rotation.y=angle;g.add(board);
  board.scale.setScalar(k);
  box(board,m.charcoal,0,0,0,2.81,1.58,.085);
  box(board,m.glassDark,0,0,.047,2.70,1.46,.022);
  for(const s of [-1,1]){
    box(board,m.brass,0,s*.687,.065,2.62,.033,.015);
    for(let j=0;j<7;j++)box(board,j<3?m.amber:azure,-1.16+j*.137,s*.61,.07,.111,.044,.02);
  }
  for(let j=0;j<28;j++)box(board,j%3?m.trim:azure,1.21*Math.sin(j*36),.51*Math.sin(j*7),.071,.013,.013,.008);
  for(let i=0;i<5;i++){
    const mesh=put(board,new T.RingGeometry(.438+i*.177,.451+i*.177,52),i%2?azure:sea,0,0,.079+i*.002);
    mesh.scale.y=.25+.036*i;mesh.rotation.z=.227;
  }
  for(const [x,y,r,mat] of [[0,0,.159,m.luminous],[-.43,.03,.062,m.amber],[.76,-.12,.087,azure],[-.86,-.489,.043,sea]]){
    put(board,new T.CircleGeometry(r,24),mat,x,y,.101);
  }
}
export function furnishSchool(g,m,wall,room){
  // The directory gives the three-by-five pattern. The side door and
  // pale desks in The Nagus inform orientation and the aisle to the front.
  const consoleDesk=schoolDesk(m);
  for(const x of [-1.15,.36,1.87])for(let j=0;j<5;j++){
    const z=1.95+1.14*j;
    const desk=consoleDesk.clone();
    desk.rotation.y=Math.PI/2;desk.position.set(x,0,z);
    g.add(desk);
    wall(x-.17,z,x+.137,z,.465);
  }
  for(let i=1;i<room.outline.length;i++){
    const a=room.outline[i],b=room.outline[(i+1)%room.outline.length];
    const [section,w]=panel(g,'Classroom pier',a,b);
    box(section,slate,0,1.596,.085,w,2.966,.052);
    box(section,warm,0,2.91,.109,w,.4,.091);
    for(const s of [-1,1]){
      const c=w/2,reach=Math.min(1.72,c*.92);
      face(section,warm,[[s*(c-.084),1.68],[s*(c-.27),1.91],[s*(c-.39),2.24],
        [s*(c-reach),2.734],[s*c,2.88],[s*c,.106],[s*(c-.084),.106]],.121,.089);
      stripe(section,m.cream,s*(c-.387),2.254,s*(c-reach),2.748,.212,.049);
    }
    box(section,m.luminous,w/2-.071,1.557,.211,.074,2.75,.057);
  }
  chart(g,m,-3.785,1.721,4.23,Math.PI/2,1.32);
  chart(g,m,3.795,1.76,4.23,-Math.PI/2,.76);
  chart(g,m,.36,1.72,8.242,Math.PI,.71);
  box(g,m.charcoal,0,.395,7.995,3.01,.79,.473);
  box(g,m.trim,0,.821,7.986,3.115,.083,.526);
  for(let j=0;j<8;j++)box(g,j%2?m.metal:m.cream,-1.30+.372*j,.442,7.749,.342,.55,.039);
  for(const x of [-1.24,1.17]){
    put(g,new T.CylinderGeometry(.128,.128,.419,20),slate,x,1.072,7.984);
    box(g,m.teal,x,1.091,7.856,.046,.24,.012);
    for(const y of [.899,1.277])put(g,new T.CylinderGeometry(.143,.143,.038,20),m.metal,x,y,7.984);
  }
  wall(-1.53,7.996,1.53,7.996,.27);
}
