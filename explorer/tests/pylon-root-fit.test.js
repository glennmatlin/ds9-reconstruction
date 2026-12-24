import assert from 'node:assert/strict';
import test from 'node:test';
import {MathUtils,Raycaster,Vector3} from 'three';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';
import {rootPanels} from '../src/pylon-foot.js';
import profile from '../src/pylon-pocket-profile.json' with {type:'json'};
import {buildDocking} from '../src/docking.js';
import {primary} from '../src/primary-plan.js';
import {deck} from '../src/ring-layout.js';
import {transit} from '../src/transit-plan.js';

test('The compact physical shoulder preserves access visibility, seated rear contacts and the gate clearance',()=>{
  const palette=materials(),model=buildPylons(palette,{pocketDetail:'preview',fitRootCladding:true});
  model.updateMatrixWorld(true);
  const upper=model.getObjectByName('Upper docking pylon 1'), ray=new Raycaster();
  const named=name=>upper.children.filter(mesh=>mesh.name===name);
  const feet=named('Flared pylon foot'), plates=named('Stepped pylon root plates');
  const skin=named('Tapered curved hull').concat(feet);
  const cases=named('Rounded pylon pocket casting');
  const support=skin.concat(named('Inboard root web'));
  function closed(meshes){
    const edges=new Map();
    for(const mesh of meshes){
      const {index,attributes:{position}}=mesh.geometry;
      const point=i=>new Vector3().fromBufferAttribute(position,index?index.getX(i):i);
      for(let i=0;i<(index?.count??position.count);i+=3){
        const a=point(i),b=point(i+1),c=point(i+2);
        assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).length()>1e-7,'degenerate plate');
        const v=[a,b,c].map(p=>p.toArray().join(','));
        for(let j=0;j<3;j++){
          const k=v[j]+' / '+v[(j+1)%3];
          assert.ok(!edges.has(k),'Repeated directed edge '+k);
          edges.set(k,v[(j+1)%3]+' / '+v[j]);
        }
      }
    }
    for(const reverse of edges.values())assert.ok(edges.has(reverse),'Missing return '+reverse);
  }
  feet.forEach(m=>closed([m]));
  closed(plates);
  // The three reference gaps now intentionally expose the original carrier.
  const gaps=[[[18.5,43.5],[74.05,73],[74.35,76.4]],
    [[16.5,30],[100.05,99.25],[100.35,101.65]],
    [[16,23],[127.05,126.7],[127.35,127.85]]];
  const gapAt=(y,z)=>gaps.some(([span,below,above])=>{
    const f=MathUtils.clamp(MathUtils.inverseLerp(...span,Math.abs(z)),0,1);
    return y>MathUtils.lerp(...below,f)&&y<MathUtils.lerp(...above,f);
  });
  let count=0, intentionalGaps=0, failures=[],minFront=Infinity,minRear=Infinity,maxRear=0;
  const direct=[];
  for(const panel of rootPanels){
    const rowCounts={front:0,rear:[0,0],maxRear:0,largestGap:0};
    for(let i=1;i<panel.length;i++){
      for(const t of [.1,.4,.5,.8,.9]){
        const [y,l,r]=panel[i].map((v,j)=>panel[i-1][j]+(v-panel[i-1][j])*t);
        for(const sign of [-1,1])for(const f of [.1,.3,.5,.7,.9]){
          const z=sign*(l+(r-l)*f);
          ray.set(new Vector3(740,y,z),new Vector3(-1,0,0));
          const first=ray.intersectObject(upper)[0],seat=ray.intersectObjects(skin,false)[0];
          const hits=ray.intersectObjects(plates,false);
          const front=hits[0]?.distance,rear=hits.at(-1)?.distance;
          if(gapAt(y,z)&&first?.object.name!=='Stepped pylon root plates'){
            assert.ok(seat&&skin.includes(first.object)&&hits.length===0,'Unintended gap exposure');
            intentionalGaps++;
          }else if(first?.object.name!=='Stepped pylon root plates'||!seat||front>=seat.distance)
            failures.push([y,z,first?.object.name,front,seat?.distance,rear]);
          else{
            minFront=Math.min(minFront,seat.distance-front);
            rowCounts.front++;
            if(rear>seat.distance){
              rowCounts.rear[sign>0?1:0]++;
              minRear=Math.min(minRear,rear-seat.distance);
              maxRear=Math.max(maxRear,rear-seat.distance);
              rowCounts.maxRear=Math.max(rowCounts.maxRear,rear-seat.distance);
            }else rowCounts.largestGap=Math.max(rowCounts.largestGap,seat.distance-rear);
            count++;
          }
        }
      }
    }
    direct.push(rowCounts);
  }
  assert.equal(count+intentionalGaps,700);
  assert.equal(intentionalGaps,8);
  for(const [span,below,above] of gaps)for(const sign of [-1,1])for(const f of [.05,.25,.50,.75,.95]){
    const z=sign*MathUtils.lerp(...span,f),a=MathUtils.lerp(...below,f),b=MathUtils.lerp(...above,f);
    for(const [height,lid] of [[a-.35,true],[(a+b)/2,false],[b+.35,true]]){
      ray.set(new Vector3(740,height,z),new Vector3(-1,0,0));
      const first=ray.intersectObject(upper)[0];
      assert.ok(first&&((first.object.name==='Stepped pylon root plates')===lid),[height,z,lid]);
    }
  }
  console.log("seat contacts",direct,"max penetration",maxRear);
  console.log("breakdown",failures.reduce((acc,f)=>{const k=f[2]!=="Stepped pylon root plates"?"occluded":f[3]>=f[4]?"front":f[5]<=f[4]?"rear":"other";acc[k]=(acc[k]??0)+1;return acc;},{}));
  console.log('plates',count,'failed',failures.length,'minimum front',minFront,'minimum rear',minRear,failures.slice(0,9));
  function depth(sign,u,height,objects){
   const c=Math.sqrt(1-.32**2),normal=new Vector3(-.32,0,sign*c);
   const start=new Vector3(c*u,height,sign*.32*u).addScaledVector(normal,280);
   ray.set(start,normal.negate());return ray.intersectObjects(objects,false)[0];
  }
  let pocketCount=0,pocketFailures=[];
  for(const [j,sign] of [-1,1].entries()){
   const cast=cases[j];
   for(const {low,high,inner,outer,width} of profile.wells)for(const f of [.41,.51,.63]){
     const y=low+(high-low)*f,u=inner+(outer-inner)*f,floorU=u+width*.284,lipU=u+width*.515;
     const hit=depth(sign,floorU,y,[cast]),shell=depth(sign,floorU,y,support);
     const lip=depth(sign,lipU,y,[cast]),rim=depth(sign,lipU,y,support);
     const visible=depth(sign,floorU,y,upper.children.filter(obj=>obj.isMesh));
     if(!hit||!shell||!lip||!rim||hit.face.materialIndex!==1||lip.face.materialIndex!==0||
         shell.distance-hit.distance<=.40||rim.distance-lip.distance<=shell.distance-hit.distance+.14||visible?.object!==cast)
       pocketFailures.push([y,sign,visible?.object.name,hit?.face.materialIndex,lip?.face.materialIndex]);
     else pocketCount++;
   }
  }
  console.log('pockets',pocketCount,'failed',pocketFailures.length,pocketFailures.slice(0,9));
  const docking=buildDocking(palette);docking.updateMatrixWorld(true);
  let nearest=Infinity,checked=0;
  for(const [i,axis] of model.children.entries()){
   const dock=docking.getObjectByName('Primary docking port '+120*i+'°');
   const panel=dock.getObjectByName('Closed 81.5 by 36.7 metre swing panel');
   assert.equal(dock.userData.connection.faceRadiusMetres,primary.face);
   const d=new Vector3(-1,0,0).transformDirection(axis.matrixWorld);
   for(const r of [.34,.5,.66,.82,.95,.985])for(let step=0;step<48;step++){
     const theta=(step+.37)*Math.PI/24,z=r*40.75*Math.cos(theta),v=r*18.35*Math.sin(theta);
     if(Math.hypot(z,v)<transit.outer+.05)continue;
     ray.set(new Vector3(740,deck+transit.axis+v,z).applyMatrix4(axis.matrixWorld),d);
     const [face]=ray.intersectObject(panel,false),[blade]=ray.intersectObject(axis);
     assert.ok(face);
     const gap=blade?blade.distance-face.distance:Infinity;
     nearest=Math.min(nearest,gap);checked++;
   }
  }
  console.log('approach',checked,'min gap',nearest);
  assert.equal(failures.length,0);assert.equal(pocketFailures.length,0);assert.ok(nearest>1.2);assert.ok(direct.every(row=>row.rear.every(n=>n>0)));
});
