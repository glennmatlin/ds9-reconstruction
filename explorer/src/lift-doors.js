import {box,group} from './parts.js';

// Each 1 m leaf would sweep through the walls behind the landing.
// The outer blade follows on a second track. Even with both
// leaves clear of the sill the outer edge stays within 1.71 m of center.
export function fitTracks(leaf,m,side,inside){
  const lead=group('Leading panel'),wing=group('Trailing panel');
  lead.add(...leaf.children);
  lead.scale.x=.672;
  lead.position.x=-side*.164;
  if(inside)lead.scale.z=.47;
  wing.position.set(side*.39,0,inside?.034:-.064);
  box(wing,inside?m.charcoal:m.bronze,0,inside?1.370:1.415,0,.65,inside?2.714:2.804,.018);
  box(wing,m.brass,side*.144,1.40,inside?-.011:.011,.026,2.58,.004);
  leaf.add(lead,wing);
}

export function slidePair(leaves,amount){
  for(const [i,leaf] of leaves.entries()){
    const side=i?1:-1;
    leaf.position.x=side*(.5+amount*1.03);
    leaf.getObjectByName('Trailing panel').position.x=side*(.39-.57*amount);
  }
}
