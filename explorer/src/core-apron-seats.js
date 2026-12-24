import * as T from 'three';

const innerSectors=new Set([2,4,10,14]);
// On these eight joints the angular end is beyond its cut carrier's
// pressure face. The retained inner circumferential segment is a real seat.
const lowJointFolds=new Set([1,2,3,10,11,12]);
const highJointFolds=new Set([1,10]);

function sectorOf(position){
  const a=new T.Vector3().fromBufferAttribute(position,0);
  const b=new T.Vector3().fromBufferAttribute(position,8);
  const sector=Math.round(Math.atan2(a.z+b.z,a.x+b.x)/(2*Math.PI/18));
  return (sector+18)%18;
}

// A compact folded return retains the measured outer plates and the original
// normals. The existing open-passage cuts also apply to each new seat face.
function foldEdge(panel,depth,[first,last]=[0,1]){
  const original=panel.geometry;
  const {position,normal}=original.attributes;
  if(position.count!==10||original.index.count!==24)
    throw Error('Unexpected lower shoulder panel '+panel.name);
  const point=id=>new T.Vector3().fromBufferAttribute(position,id);
  const a=point(first),b=point(last),c=a.clone().add(new T.Vector3(0,depth,0)),
    d=b.clone().add(new T.Vector3(0,depth,0));
  const n=b.clone().sub(c).cross(a.clone().sub(c)).normalize();
  const start=position.count;
  original.setAttribute('position',new T.Float32BufferAttribute(
    [...position.array,...a.toArray(),...b.toArray(),...c.toArray(),...d.toArray()],3));
  original.setAttribute('normal',new T.Float32BufferAttribute(
    [...normal.array,...n.toArray(),...n.toArray(),...n.toArray(),...n.toArray()],3));
  original.setIndex([...original.index.array,start+1,start,start+2,start+1,start+2,start+3]);
  original.boundingBox=null;
  original.boundingSphere=null;
}

export function seatVentralCoreApron(core){
  const promenade=core.getObjectByName('Promenade and upper core');
  if(!promenade)throw Error('Missing Promenade apron');
  const count={outer:0,joint:0,inner:0,relocated:0};
  for(const panel of promenade.children){
    if(!panel.isMesh)continue;
    if(panel.name==='Ventral outer apron'){
      foldEdge(panel,.44);count.outer++;
    }else if(panel.name==='Soffit panel joint'){
      const position=panel.geometry.attributes.position;
      const radius=Math.hypot(position.getX(0),position.getZ(0));
      const relocated=(radius<125?lowJointFolds:highJointFolds).has(sectorOf(position));
      foldEdge(panel,.14,relocated?[6,4]:[0,1]);count.joint++;
      if(relocated)count.relocated++;
    }else if(panel.name==='Ventral shoulder facing'&&innerSectors.has(sectorOf(panel.geometry.attributes.position))){
      foldEdge(panel,.44);count.inner++;
    }
  }
  if(count.outer!==18||count.joint!==36||count.inner!==4||count.relocated!==8)
    throw Error('Missing repeated lower shoulder panels '+JSON.stringify(count));
}
