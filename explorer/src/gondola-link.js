import {batch,box,group} from './parts.js';
import {bladePoint} from './blade-plan.js';
import {gondolaDoor,gondolaRear} from './gondola-plan.js';

export function controlPassage(floor,m,wall,area){
  if(area.n!==41)return;
  const g=group('Gondola passage');
  const {t,half:w,height:h}=gondolaDoor;
  const length=area.crew.station-area.crew.x-gondolaRear;
  const mid=length*.5,n=Math.ceil(length/3.1);
  const point=(x,z)=>bladePoint(area,x+gondolaRear,t+z);
  box(g,m.deck,mid,-.068,0,length,.136,2*w+.12);
  box(g,m.charcoal,mid,h+.147,0,length,.174,2*w+.16);
  for(const s of [-1,1]){
    const z=s*(w+.092);
    wall(...point(0,z),...point(length,z),.119);
    box(g,m.wall,mid,1.43,z,length,2.86,.112);
    box(g,m.bronze,mid,.252,z,length,.209,.156);
    box(g,m.brass,mid,.005,s*(w-.24),length,.009,.031);
    box(g,m.metal,mid,2.342,z,length,.122,.155);
    for(let i=0;i<n;i++){
      const x=length*(i+.5)/n;
      box(g,m.charcoal,x,1.378,z,length/n-.392,1.698,.120);
      box(g,m.metal,x,1.392,z,length/n-.581,1.412,.135);
      box(g,m.bronze,x,h/2,z,.134,h,.184);
      box(g,m.teal,x,2.156,z,.153,.091,.195);
    }
  }
  for(let i=0;i<n;i++){
    const x=length*(i+.5)/n;
    box(g,m.bronze,x,h+.039,0,.147,.078,2*w+.177);
    box(g,m.luminous,x,h+.001,0,.118,.017,1.39);
    box(g,m.metal,x,.003,0,.052,.006,w*1.53);
  }
  const root=batch(g);
  root.name=g.name;
  const [x,z]=point(0,0);
  root.position.set(x,0,z);
  root.rotation.y=area.tip.axis.angle;
  floor.add(root);
  return root;
}
