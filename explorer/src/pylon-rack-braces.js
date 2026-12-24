import {BufferGeometry,Float32BufferAttribute,Mesh,Raycaster,Vector3} from 'three';
import profile from './pylon-pocket-profile.json' with {type:'json'};

const across=Math.sqrt(1-.32**2);
const well=profile.wells[2];
const webWidth=2.10;
const relief=.46;
const embed=.26;

function point([row,transverse]){
  return [
    well.inner+(well.outer-well.inner)*row+well.width*transverse,
    well.low+(well.high-well.low)*row,
  ];
}

function web(casting,sign,mat){
  // The browser keeps the angled cover geometry from the existing compact
  // proxy. Shorten the brace endpoints into its clipped perimeter.
  const [a,b]=(sign<0?[[.28,.10],[.68,-.06]]:[[.38,.10],[.68,-.06]]).map(point);
  const du=b[0]-a[0],dy=b[1]-a[1];
  const length=Math.hypot(du,dy);
  const offset=[dy*webWidth/(2*length),-du*webWidth/(2*length)];
  const normal=new Vector3(-.32,0,sign*across);
  const proxy=new Mesh(casting.geometry,casting.material);
  proxy.updateMatrixWorld();
  const ray=new Raycaster();
  const positions=[];
  for(const center of [a,b]){
    const surface=[];
    for(const dir of [-1,1]){
      const [u,y]=center.map((value,k)=>value+dir*offset[k]);
      const origin=new Vector3(across*u,y,sign*.32*u).addScaledVector(normal,280);
      ray.set(origin,normal.clone().negate());
      const hits=ray.intersectObject(proxy,false);
      const seat=hits[0],floor=hits.find(hit=>hit.face.materialIndex===1);
      if(!seat||seat.face.materialIndex!==0||!floor||floor.distance-seat.distance<.02)
        throw Error('Diagonal rack brace left its actual compact cover '+JSON.stringify({sign,u,y,hits:hits.map(h=>[h.face.materialIndex,h.distance])}));
      surface.push(seat.point);
    }
    for(const [site,depth] of [[0,-embed],[1,-embed],[1,relief],[0,relief]]){
      positions.push(...surface[site].clone().addScaledVector(normal,depth).toArray());
    }
  }
  const get=i=>new Vector3().fromArray(positions,i*3);
  for(let k=1;k<10;k++)for(const j of [0,1]){
    const root=get(j).lerp(get(j+4),k/10);
    const crest=get(3-j).lerp(get(7-j),k/10);
    ray.set(root.clone().addScaledVector(normal,3),normal.clone().negate());
    const hit=ray.intersectObject(proxy,false)[0];
    if(!hit||hit.face.materialIndex!==0||hit.point.clone().sub(root).dot(normal)<.005||crest.sub(hit.point).dot(normal)<.035)
      throw Error('Compact diagonal web loses its fitted cover between the endpoints');
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  // Ten triangles for the crown, closed edges and ends. The embedded
  // reverse face is omitted once the editable model has been checked.
  const ids=[0,3,1,1,3,2,4,5,7,5,6,7,
    0,4,7,0,7,3,1,2,6,1,6,5,2,3,7,2,7,6];
  const crownNormal=get(3).sub(get(2)).cross(get(7).sub(get(2)));
  if(crownNormal.dot(normal)<0)for(let i=0;i<ids.length;i+=3)[ids[i],ids[i+1]]=[ids[i+1],ids[i]];
  geo.setIndex(ids);
  geo.computeVertexNormals();
  const mesh=new Mesh(geo,mat.light);
  mesh.name='Diagonal lower rack web';
  return mesh;
}

export function addPylonRackBraces(pylons,mat){
  let count=0;
  for(const axis of pylons.children){
    const lower=axis.children.find(x=>x.name.startsWith('Lower docking pylon '));
    const castings=lower.children.filter(x=>x.name==='Rounded pylon pocket casting');
    if(castings.length!==2)throw Error('Expected both fitted lower rack castings');
    for(const [i,casting] of castings.entries()){
      lower.add(web(casting,i===0?-1:1,mat));
      count++;
    }
  }
  if(count!==6)throw Error('Expected six repeated lower rack webs');
  return count;
}
