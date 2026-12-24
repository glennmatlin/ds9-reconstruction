import {box,group} from './parts.js';
import {letters} from './fronts.js';
import {locate} from './ring-layout.js';
import {cargoStations} from './cargo-transport-plan.js';
import {cargoPad} from './cargo-pad.js';
import {place} from './express.js';

export function installCargoPads(root,m,wall){
  const area=group('Docking Ring cargo transporters');
  const plan=cargoPad(m);
  for(const {id,pose,setback=0} of cargoStations){
    const unit=place(plan.mesh.clone(),pose);
    unit.name=id;area.add(unit);
    const badge=group(id+' identifier');
    badge.rotation.y=Math.PI;badge.position.z=-setback-.08;
    if(setback){
      const run=setback+.02;
      box(unit,m.deck,0,-.078,-setback/2,4.12,.155,run);
      box(unit,m.wall,0,3.084,-setback/2,4.16,.568,run);
      for(const s of [-1,1]){
        box(unit,m.wall,s*2.04,1.42,-setback/2,.18,2.84,run);
        box(unit,m.bronze,s*1.965,.19,-setback/2,.079,.31,run);
        box(unit,m.teal,s*1.948,2.57,-setback/2,.028,.056,run);
        wall(...locate(pose,s*2.04,-setback),...locate(pose,s*2.04,.28),.132);
      }
    }
    box(badge,m.charcoal,0,3.044,.066,3.76,.348,.10);
    letters(badge,id.toUpperCase(),m.amber,3.53,3.044,.186,.13);
    unit.add(badge);
    for(const [x,z,u,d,r] of plan.walls)wall(...locate(pose,x,z),...locate(pose,u,d),r);
  }
  root.add(area);
  return {area,plan};
}
