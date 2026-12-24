import {group} from './parts.js';
import {deck,locate} from './ring-layout.js';
import {rescueBanks} from './rescue-plan.js';
import {buildEscapeApproach} from './escape-stairs.js';
import {buildEscapeGallery} from './escape-gallery.js';

export function buildRescue(root,m,walls){
  const banks=group('Lifeboat stations');
  root.add(banks);
  const decks=rescueBanks.map(bank=>{
    const {name,pose,level,boardY,entryY}=bank;
    const floor=group(name);
    floor.rotation.y=pose.angle;
    floor.position.set(pose.x,entryY-deck,pose.z);
    banks.add(floor);
    const approach=buildEscapeApproach(m,bank);
    const gallery=buildEscapeGallery(m,bank);
    gallery.mesh.position.y=boardY-entryY;
    for(const {mesh,edges} of [approach,gallery]){
      floor.add(mesh);
      for(const [x,z,u,v,r] of edges)walls[level](...locate(pose,x,z),...locate(pose,u,v),r);
    }
    return {bank,floor};
  });
  return {banks,decks};
}
