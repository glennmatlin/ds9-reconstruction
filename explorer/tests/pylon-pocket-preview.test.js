import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';
import profile from '../src/pylon-pocket-profile.json' with {type:'json'};

const palette=materials();
const legacy=buildPylons(palette);
const preview=buildPylons(palette,{pocketDetail:'preview'});
const detail=buildPylons(palette,{pocketDetail:'detail'});
for(const model of [legacy,preview,detail])model.updateMatrixWorld(true);

const name='Rounded pylon pocket casting';
const supports=['Tapered curved hull','Flared pylon foot','Inboard root web'];
const retained=[...supports,'Stepped pylon root plates','Paired pylon rack','Sealed transparent viewport'];
const half=model=>model.getObjectByName('Upper docking pylon 1');
const children=(model,label)=>half(model).children.filter(obj=>obj.name===label);

function signatures(objects){
  return objects.map(({geometry:{attributes,index}})=>[
    Array.from(attributes.position.array),Array.from(index?.array??[]),
  ]);
}

test('all pylons share the preview casting while retaining the measured pressure and gate faces',()=>{
  for(const mode of [preview,detail]){
    const geometries=children(mode,name).map(mesh=>mesh.geometry);
    assert.equal(geometries.length,2);
    for(const axis of mode.children)for(const blade of axis.children){
      assert.deepEqual(blade.children.filter(mesh=>mesh.name===name).map(mesh=>mesh.geometry),geometries);
    }
    for(const label of retained)assert.deepEqual(signatures(children(mode,label)),signatures(children(legacy,label)));
  }
  assert.deepEqual(children(legacy,name),[]);
});

function depth(ray,sign,u,height,objects){
  const c=Math.sqrt(1-.32**2),normal=new Vector3(-.32,0,sign*c);
  const origin=new Vector3(c*u,height,sign*.32*u).addScaledVector(normal,280);
  ray.set(origin,normal.negate());
  return ray.intersectObjects(objects,false)[0];
}

test('the four actual pocket floors sit below their visible lips and in front of the support',()=>{
  const ray=new Raycaster();
  for(const model of [preview,detail]){
    const blade=half(model);
    const skin=blade.children.filter(obj=>supports.includes(obj.name));
    for(const [j,sign] of [-1,1].entries()){
      const cast=children(model,name)[j];
      for(const {low,high,inner,outer,width} of profile.wells)for(const f of [.41,.51,.63]){
        const y=low+(high-low)*f,u=inner+(outer-inner)*f;
        const floorU=u+width*.284,lipU=u+width*.515;
        const hit=depth(ray,sign,floorU,y,[cast]);
        const shell=depth(ray,sign,floorU,y,skin);
        const lip=depth(ray,sign,lipU,y,[cast]);
        const rimShell=depth(ray,sign,lipU,y,skin);
        assert.ok(hit && shell && lip && rimShell);
        assert.equal(hit.face.materialIndex,1);
        assert.equal(lip.face.materialIndex,0);
        assert.ok(shell.distance-hit.distance>.40);
        assert.ok(rimShell.distance-lip.distance>shell.distance-hit.distance+.14);
        assert.equal(depth(ray,sign,floorU,y,blade.children.filter(obj=>obj.isMesh)).object,cast);
      }
    }
  }
});

test('the tipward cap rolls diagonally above the fixed fourth well',()=>{
  const ray=new Raycaster();
  for(const [model,mode] of [[preview,'preview'],[detail,'detail']]){
    const shape=profile[mode],last=profile.wells.at(-1);
    const outline=shape.coordinates.length;
    const ends=shape.outside.map((co,i)=>({co,i})).filter(({co:[,h]})=>h===194.8);
    assert.equal(ends.length,2);
    const [[a],[b]]=ends.map(({co})=>co).sort((x,y)=>x[0]-y[0]);
    const skin=half(model).children.filter(obj=>supports.includes(obj.name));
    for(const [j,sign] of [-1,1].entries()){
      const cast=children(model,name)[j];
      const {position}=cast.geometry.attributes;
      const points=ends.map(({co:[u],i})=>({u,p:new Vector3().fromBufferAttribute(position,outline+i)}))
        .sort((x,y)=>x.u-y.u);
      assert.ok(Math.abs((points[1].p.y-points[0].p.y)/(b-a)-.31)<.0001);
      for(const {u,p} of points){
        assert.ok(p.y-last.high>7);
        const hit=depth(ray,sign,u,p.y,skin);
        assert.ok(hit && hit.point.clone().sub(p).dot(new Vector3(-.32,0,sign*Math.sqrt(1-.32**2)))>.20);
      }
    }
  }
});

test('the exterior casting leaves the full docking-rim approach unobstructed',()=>{
  const ray=new Raycaster(),from=new Vector3(),direction=new Vector3();
  for(const axis of preview.children){
    direction.set(-1,0,0).transformDirection(axis.matrixWorld);
    const casting=axis.children.flatMap(blade=>blade.children.filter(obj=>obj.name===name));
    for(const size of [.4,.7,.92,.985])for(let i=0;i<45;i++){
      const theta=2*Math.PI*i/45;
      from.set(748,size*18.35*Math.sin(theta),size*40.75*Math.cos(theta)).applyMatrix4(axis.matrixWorld);
      ray.set(from,direction);
      const intersections=ray.intersectObjects(casting,false);
      assert.ok(!intersections.some(hit=>hit.distance<97));
    }
  }
});

test('the production browser view keeps its established draw and triangle budget',()=>{
  const model=assembledStation();
  let draws=0,triangles=0;
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    draws++;
    triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;
  });
  assert.ok(draws<=180 && triangles<500000,JSON.stringify({draws,triangles}));
});

test('the moved strip feet remain embedded on the open-bay flank between loft rows',()=>{
  const ray=new Raycaster(),c=Math.sqrt(1-.32**2);
  const lower=y=>{
    const i=profile.bounds.findIndex(row=>row[0]>=y);
    const [a,b]=profile.bounds.slice(i-1,i+1);
    return a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0]);
  };
  for(const [model,stations] of [[preview,5],[detail,13]]){
    const blade=half(model);
    const pressure=blade.children.filter(obj=>supports.includes(obj.name));
    for(const [j,sign] of [-1,1].entries()){
      const cast=children(model,name)[j];
      const {index,attributes:{position},groups}=cast.geometry;
      const group=groups.find(row=>row.materialIndex===2);
      const vertices=[...new Set(index.array.slice(group.start,group.start+group.count))].sort((a,b)=>a-b);
      assert.equal(vertices.length,stations*6);
      const normal=new Vector3(-.32,0,sign*c);
      const tangent=new Vector3(c,0,sign*.32);
      const points=vertices.map(i=>new Vector3().fromBufferAttribute(position,i));
      for(const [lane,limits] of [[0,[-7.1,.95]],[1,[-13.5,-7.3]]]){
        for(let k=0;k<stations;k++){
          const row=(lane*stations+k)*3;
          const crest=points[row+1];
          assert.ok(crest.dot(tangent)<lower(crest.y)-1);
          for(const [rim,offset] of [[0,limits[0]],[2,limits[1]]]){
            const vertex=points[row+rim];
            assert.ok(Math.abs(vertex.dot(tangent)-lower(vertex.y)-offset)<.0001);
            const inspect=sample=>{
              const sea=depth(ray,sign,sample.dot(tangent),sample.y,pressure);
              assert.ok(sea && sea.point.clone().sub(sample).dot(normal)>.04);
            };
            inspect(vertex);
            if(k>0)for(const part of [.25,.5,.75]){
              inspect(points[row+rim-3].clone().lerp(vertex,part));
            }
          }
        }
      }
    }
  }
});

test('the second cover follows its tapered floor on both flanks without cutting into the pressure body',()=>{
  const ray=new Raycaster();
  const {low,high,inner,outer,width,depth:seat,depthProfile}=profile.wells[1];
  assert.equal(seat,1.91);
  assert.deepEqual(depthProfile,[1.57,79,87,106,112]);
  const c=Math.sqrt(1-.32**2);
  for(const model of [preview,detail]){
    const skin=half(model).children.filter(obj=>supports.includes(obj.name));
    for(const [j,sign] of [-1,1].entries()){
      const cast=children(model,name)[j];
      for(const h of [70,70.375,71,76.24,78,79,80,82,84,87,91,94,98,104,106,108,110,112,114.5]){
        const center=inner+(outer-inner)*(h-low)/(high-low);
        const offsets=h<73||h>111?[-.12,-.035,.01,.12]:[-.375,-.277,-.116,.031,.147,.277,.375];
        for(const x of offsets){
          const u=center+x*width;
          const shell=depth(ray,sign,u,h,skin);
          const hits=ray.intersectObject(cast,false);
          const lid=h>80&&h<103 && Math.abs(x)<.1;
          const first=hits[0];
          const bed=hits.find(hit=>hit.face.materialIndex===1&&hit.distance>first.distance+(lid ? .25 : -.0001));
          assert.ok(shell&&first&&bed,[j,h,x].join(','));
          assert.ok(shell.distance-bed.distance>.4,[j,h,x].join(','));
          if(!lid)continue;
          assert.equal(first.face.materialIndex,0);
          assert.ok(Math.abs(bed.distance-first.distance-.33)<.0002);
          assert.ok(first.face.normal.dot(new Vector3(-.32,0,sign*c))>0);
        }
      }
    }
  }
});
