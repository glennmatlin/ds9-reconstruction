import {batch,box,group} from './parts.js';
import {place} from './express.js';
import {bulkTank} from './engineering-equipment.js';
import {bulkGallery,reserves,tanks} from './service-plan.js';
import {barrier,enclosure,lanes,polygon} from './service-shell.js';

export const surgeWell=p=>polygon(3.38,36,p);

// The tall wells penetrate the common slab once. Each visitor floor
// needs its own physical rails and its own navigation barriers.
export function buildBulkGallery(m,wall){
  const {axis,y,ledge,title}=bulkGallery;
  const g=group(title),trim=group('Bulk tank platforms');
  g.add(enclosure(bulkGallery,m,wall,[]));
  const shell=bulkTank(m);
  for(const [i,pose] of tanks.entries()){
    barrier(trim,m,wall,surgeWell(reserves[i]));
    const capsule=place(shell.clone(),{...pose,y:axis-y});
    capsule.name='Horizontal bulk tank '+(i+1);
    g.add(capsule);
    const rack=place(group('Horizontal cradle'),pose);
    trim.add(rack);
    for(const s of [-1,1]){
      const height=axis-ledge-4.28;
      box(rack,m.bronze,s*6.10,ledge-y+height/2,0,1.15,height,4.65);
      box(rack,m.charcoal,s*6.10,axis-y-4.31,0,1.01,.50,6.41);
      for(const d of [-1,1])box(rack,m.metal,s*6.10,axis-y-3.58,d*2.97,.99,1.58,.69);
    }
  }
  lanes(trim,m,18.27);
  g.add(batch(trim));
  return g;
}
