import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {endWall,terminals} from '../src/pylon-layout.js';
import {castingScale as s,coupling,pad} from '../src/pylon-socket.js';
import {locate,relative} from '../src/ring-layout.js';
import {station} from '../src/station.js';

const exterior=station();
const pylons=exterior.getObjectByName('Pylons');
exterior.updateMatrixWorld(true);
const ray=new Raycaster();
const angles=Array.from({length:12},(_,i)=>(i+.25)*Math.PI/6);

function world(terminal,r,y,u){
  const [x,z]=locate(terminal.axis,r,terminal.sign*u);
  return new Vector3(x,terminal.sign*y,z);
}

function probe(terminal,from,to,y,u,object=pylons){
  const start=world(terminal,from,y,u),end=world(terminal,to,y,u);
  ray.far=start.distanceTo(end);
  ray.set(start,end.sub(start).normalize());
  const [hit]=ray.intersectObject(object);
  return hit&&relative(terminal.axis,[hit.point.x,hit.point.z])[0];
}

function near(value,expected,tolerance,context){
  assert.ok(Math.abs(value-expected)<tolerance,context+' at '+value+' m, expected '+expected+' m');
}

test('every finished pylon has a circular lip around a real, sealed recess',()=>{
  assert.equal(terminals.length,6);
  near(coupling.height,469.5,.001,'coupling center height');
  near(coupling.lip,289.10,.001,'lip station');
  near(coupling.seal,293.42,.001,'outer end of transfer sleeve');
  assert.ok(s*3.07>1.16+.65,'seal bore clearance');
  for(const terminal of terminals){
    const name=terminal.name;
    for(const angle of angles){
      const check=(r,end)=>{
        const y=coupling.height+r*Math.cos(angle),u=r*Math.sin(angle);
        return probe(terminal,278,end,y,u);
      };
      for(const r of [3.55,3.79])near(check(r*s,291),coupling.lip,.06,name+' collar at '+angle);
      assert.equal(check(4.18*s,289.6),undefined,name+' lip extends beyond its diameter');
      assert.equal(check(2.68*s,293.34),undefined,name+' skin across the coupling opening');
      near(check(2.68*s,294.0),coupling.seal,.06,name+' recessed closed end');
    }
    near(probe(terminal,278,294.0,coupling.height+.08,.12),coupling.seal,.05,name+' center');
    assert.ok(coupling.seal-coupling.lip>4,name+' shallow recess');
  }
});

test('each pad has a raised inner square with a recessed centre and two tapered shoulders',()=>{
  for(const terminal of terminals)for(const side of [-1,1]){
    const center=side*coupling.spacing/2,{insertHeight:y,insertFace}=coupling;
    const tap=(dv,du)=>probe(terminal,264,290,y+s*dv,center+s*du);
    const inner=-side*.86;
    for(const [dy,du] of [[2.24,0],[-2.24,0],[0,2.45],[0,-2.45]]){
      near(tap(dy,du),insertFace,.07,terminal.name+' pad '+side);
    }
    for(const [dy,du] of [[1.12,0],[-1.12,0],[0,1.16],[0,-1.16]]){
      near(tap(dy+.025,inner+du),insertFace-pad.step,.02*s,terminal.name+' step '+side);
    }
    near(tap(.025,inner),insertFace-pad.step+pad.recess,.02*s,terminal.name+' recess');
    for(const sign of [-1,1]){
      const rim=tap(0,sign*2.86),flank=tap(0,sign*3.25),shoulder=tap(0,sign*4.24);
      assert.ok(rim>insertFace+.40*s&&rim<insertFace+.68*s,terminal.name+' rim '+[side,sign]);
      assert.ok(flank>rim+1.3*s&&shoulder>flank+3.0*s,terminal.name+' taper '+[side,sign]);
    }
  }
});

test('all twelve braced cheeks reveal a recessed bed through the finished hull',t=>{
  let ribs=0,beds=0;
  for(const terminal of terminals)for(const side of [-1,1]){
    const reach=(r,y)=>{
      const level=coupling.height+(y-coupling.height)*s;
      const a=world(terminal,r,level,30*side);
      ray.set(a,world(terminal,r,level,0).sub(a).normalize());
      ray.far=27;
      return (30-ray.intersectObject(pylons,true)[0]?.distance)/s;
    };
    for(const r of [291.28,292.48,293.52,294.72]){
      const skin=11.2+(r<291.7?4.88+1.16*(r-278.20)/13.50:6.04+.61*(r-291.70)/9.64);
      for(const y of [470.83,471.54,473.19,474.12,475.91]){
        near(reach(r,y),skin-.87,.012,terminal.name+' pocket floor at '+[r,y,side]);
        beds++;
      }
      for(const y of [469.70,472.44,475.19]){
        near(reach(r,y),skin+.09,.035,terminal.name+' rib at '+[r,y,side]);
        ribs++;
      }
      near(reach(r,476.89),skin,.018,terminal.name+' rim');
    }
  }
  assert.equal(beds,240);assert.equal(ribs,144);
  t.diagnostic(beds+' bed samples and '+ribs+' raised rib samples on six installed heads');
});

test('the closed passenger seals stay coaxial and behind the exterior docking heads',()=>{
  const inside=interior();
  inside.root.updateMatrixWorld(true);
  for(const terminal of terminals){
    const name=terminal.name;
    const room=inside.root.getObjectByName(name+' passenger terminal');
    assert.ok(room,name+' missing terminal');
    const seal=room.localToWorld(new Vector3(0,1.36,endWall));
    const [r,u]=relative(terminal.axis,[seal.x,seal.z]);
    near(r,303,.02,name+' terminal seal radius');
    near(u,0,.02,name+' terminal seal centerline');
    near(seal.y,terminal.sign*469.5,.02,name+' terminal seal height');
    for(const [dy,lateral] of [[0,.08],[-.62,0],[.63,0],[0,-.65],[.34,.62]]){
      const y=coupling.height+dy;
      assert.equal(probe(terminal,278,coupling.seal-.04,y,lateral,room),undefined,
        name+' passenger furnishings in the exterior recess');
      const behind=probe(terminal,coupling.seal+.05,303.6,y,lateral,room);
      assert.ok(behind>302.25&&behind<302.60,name+' first passenger bulkhead at '+behind);
      assert.equal(probe(terminal,303.30,306.25,y,lateral),undefined,
        name+' exterior shell intrudes into the inner threshold');
    }
  }
});
