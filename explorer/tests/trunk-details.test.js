import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {finishes} from '../src/interior-finishes.js';
import {batch,group} from '../src/parts.js';
import {fitRun} from '../src/trunk-details.js';

const m=finishes();
const cases=[
  [3.5,'ring',0],[4.1,'arm',1],[7.2,'cross',2],[9.5,'ring',3],
  [11.1,'arm',4],[14.4,'feed',5],[16.8,'ring',6],[17.1,'edge',7],
  [18.7,'cross',8],[20.4,'ring',9],[24.75,'arm',10],[31.6,'edge',11],
];
const point=(x,y,z)=>new Vector3(x,y,z);
const triangles=mesh=>(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;

function detail(length,kind,serial){
  const root=group('Maintenance run');
  fitRun(root,m,length,kind,serial);
  root.updateMatrixWorld(true);
  return root;
}

test('the fittings stay within the liner and stop before both junctions',()=>{
  for(const [length,kind,serial] of cases){
    const root=detail(length,kind,serial);
    assert.ok(root.children.length>=2);
    for(const mesh of root.children){
      assert.ok(Object.values(m).includes(mesh.material));
      const {position,normal}=mesh.geometry.attributes;
      assert.equal(normal.count,position.count);
      for(let i=0;i<position.count;i++){
        const [x,y,z]=[position.getX(i),position.getY(i),Math.abs(position.getZ(i))];
        assert.ok(x>.003&&x<length-.003,'junction intrusion');
        assert.ok(y>=-.13&&y<=1.53&&z<=.78,'outer shell intrusion');
        const deck=y<=.005,roof=y>=1.395,wall=z>=.636;
        assert.ok(deck||roof||wall,'crawlway intrusion at '+[x,y,z]);
      }
    }
    const bounds=new Box3().setFromObject(root);
    assert.ok(bounds.min.x>.05&&bounds.max.x<length-.05);
    assert.ok(bounds.min.z<-.65&&bounds.max.z>.65,'rails are socketed into both liners');
    if(length>=3.8){
      assert.ok(bounds.min.y<0&&bounds.max.y>1.4,'seams meet the deck and roof');
      const along=new Raycaster(point(.01,.94,0),point(1,0,0),0,length-.02);
      assert.equal(along.intersectObject(root).length,0,'eye-height crawlway ray');
    }
  }
});

test('the fitted geometry batches under 25 triangles per metre across typical and short runs',()=>{
  let metres=0,total=0;
  for(const [length,kind,serial] of cases){
    const raw=detail(length,kind,serial);
    const result=batch(raw);
    const actual=result.children.reduce((a,mesh)=>a+triangles(mesh),0);
    assert.equal(actual,raw.children.reduce((a,mesh)=>a+triangles(mesh),0));
    assert.ok(actual<=25*length,kind+' '+length+'m has '+actual+' triangles');
    metres+=length;
    total+=actual;
  }
  assert.ok(total/metres<20);
});

test('alternating monitor positions and ring cues are repeatable and visible at crawl height',()=>{
  for(const [kind,serial,side,tone] of [
    ['ring',2,1,m.teal],['ring',3,-1,m.teal],['arm',4,1,m.amber],['feed',5,-1,m.amber],
  ]){
    const root=detail(14,kind,serial),repeat=detail(14,kind,serial);
    assert.deepEqual(root.children.map(mesh=>mesh.geometry.attributes.position.array),
      repeat.children.map(mesh=>mesh.geometry.attributes.position.array));
    const screens=root.children.find(mesh=>mesh.material===tone);
    const {position}=screens.geometry.attributes;
    const targets=[];
    for(let i=0;i<position.count;i+=6)
      targets.push([position.getX(i)+.01,position.getY(i)+.004]);
    assert.ok(targets.some(([x,y])=>{
      const eye=point(x,.94,0),at=point(x,y,side*.65);
      const [hit]=new Raycaster(eye,at.sub(eye).normalize(),0,.67).intersectObject(root);
      return hit?.object.material===tone&&Math.sign(hit.point.z)===side;
    }));
  }
});
