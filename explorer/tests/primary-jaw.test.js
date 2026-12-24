import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {buildDocking} from '../src/docking.js';
import {primary} from '../src/primary-plan.js';
import {fitPrimaryJaws} from '../src/primary-jaw.js';
import {addPrimaryGateHardware} from '../src/primary-gate-hardware.js';
import {materials} from '../src/station.js';
import nativeJaw from './jaw-profile-samples.json' with {type:'json'};
import source from '../blender/src/s1a-gate-hardware.json' with {type:'json'};

const points=object=>{
  const g=object.geometry,p=g.attributes.position;
  return Array.from(g.index.array,i=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(object.matrixWorld));
};
function watertight(vertices){
  const faces=new Map();
  let volume=0;
  for(let i=0;i<vertices.length;i+=3){
    const [a,b,c]=vertices.slice(i,i+3);
    assert.ok(new T.Triangle(a,b,c).getArea()>.001);
    volume+=a.dot(b.clone().cross(c))/6;
    for(const [p,q] of [[a,b],[b,c],[c,a]]){
      const [x,y]=[p,q].map(v=>v.toArray().join('/'));
      const key=x<y?x+':'+y:y+':'+x;
      if(!faces.has(key))faces.set(key,[]);
      faces.get(key).push(x<y?1:-1);
    }
  }
  assert.ok(volume>2180&&volume<2182,volume);
  for(const pair of faces.values())assert.deepEqual(pair.sort(),[-1,1]);
  assert.equal(faces.size,144);
}

test('all six closed jaw castings keep the cuff, contact plane and inward rib seats',()=>{
  const m=materials(),dock=buildDocking(m,{previewArches:true,previewHinge:true,previewGrilles:true});
  addPrimaryGateHardware(dock,m);
  const tips=dock.children.filter(o=>o.name==='Jaw inward rib insert');
  const collars=dock.children.filter(o=>o.name==='Jaw root rib collar');
  const controls=collars.map(o=>o.geometry);
  fitPrimaryJaws(dock,m);
  dock.updateMatrixWorld(true);
  assert.equal(tips.length,6);
  assert.equal(collars.length,6);
  assert.equal(dock.getObjectByName('Vertical jaw rail'),undefined);
  assert.equal(dock.getObjectByName('Closed jaw strike pad'),undefined);
  let k=0;
  for(const angle of [0,120,240]){
    const root=dock.getObjectByName('Primary docking port '+angle+'°').getObjectByName('Primary recessed oval docking collar');
    const theta=T.MathUtils.degToRad(angle);
    const axis=new T.Vector3(Math.cos(theta),0,Math.sin(theta));
    const across=new T.Vector3(-axis.z,0,axis.x);
    for(const pair of source.pairs){
      const {sign}=pair;
      const select=name=>root.children.find(o=>o.name===name&&Math.sign(o.geometry.attributes.position.getZ(0))===sign);
      const flank=select('Jaw pad canted flank'),nose=select('Set-in jaw contact shoe');
      assert.equal(nose.material,m.hull);
      assert.equal(flank.material,m.hull);
      assert.equal(collars[k].material,m.seam);
      assert.equal(tips[k].material,m.seam);
      assert.equal(collars[k].geometry,controls[k]);
      const body=points(flank),face=points(nose),ribs=points(tips[k]);
      assert.deepEqual([body.length,face.length,ribs.length,points(collars[k]).length],[264,24,324,768]);
      watertight([...body,...face]);
      const native=nativeJaw.pairs.find(row=>row.sign===sign);
      for(const [j,shape] of [...native.next,native.tip].entries()){
        const projected=[body,face,ribs][j];
        const indices=shape.triangles.flat();
        assert.equal(projected.length,indices.length);
        for(const [index,id] of indices.entries()){
          const [x,y,z]=shape.vertices[id];
          const target=axis.clone().multiplyScalar(x).addScaledVector(across,z);
          target.y=y;
          assert.ok(projected[index].distanceTo(target)<.0001,'changed wrapped jaw '+k);
        }
      }
      for(const v of [...body,...face,...ribs]){
        assert.ok(sign*v.dot(across)>10.49);
        assert.ok(Math.hypot(v.x,v.z)<=primary.jawRadius+.001);
      }
      for(const [i,p] of pair.flank.vertices.slice(0,8).entries()){
        for(const t of [0,.41]){
          const expected=new T.Vector3(...p).lerp(new T.Vector3(...pair.flank.vertices[i+8]),t)
            .applyAxisAngle(new T.Vector3(0,1,0),-theta);
          assert.ok(body.some(q=>q.distanceTo(expected)<.0001));
        }
      }
      const ext=v=>Math.max(...v)-Math.min(...v);
      assert.ok(Math.abs(ext(face.map(v=>v.dot(across)))-2.40)<.001);
      assert.ok(Math.abs(ext(face.map(v=>v.y))-10.64)<.001);
      for(const y of [2.20,2.40]){
        const from=axis.clone().multiplyScalar(750).addScaledVector(across,sign*17.05);
        from.y=y;
        const first=new T.Raycaster(from,axis.clone().negate()).intersectObject(root)[0];
        assert.equal(first.object,nose);
        assert.ok(Math.abs(Math.hypot(first.point.x,first.point.z)-primary.jawRadius)<.002);
      }
      let buried=0,raised=0;
      for(const v of ribs){
        const cast=new T.Ray(v.clone().addScaledVector(across,-sign),across.clone().multiplyScalar(sign));
        let hit;
        for(let i=0;i<30&&!hit;i+=3)hit=cast.intersectTriangle(body[i],body[i+1],body[i+2],false,new T.Vector3());
        assert.ok(hit,'rib outside the inward wall');
        const d=sign*(v.dot(across)-hit.dot(across));
        assert.ok(d<.12&&d>-.32,d);
        if(d>.02)buried++;
        if(d<-.18)raised++;
      }
      assert.ok(buried>80&&raised>20,[buried,raised]);
      k++;
    }
  }
  assert.equal(k,6);
});
