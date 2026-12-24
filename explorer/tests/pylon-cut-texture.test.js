import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,BufferGeometry,Float32BufferAttribute,Matrix4,Vector3} from 'three';
import {carve} from '../src/passages.js';
import {assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';

const near=(a,b,tol=2e-6)=>Math.abs(a-b)<tol;
const bounds=(x0,y0,x1,y1)=>new Box3(new Vector3(x0,y0,-1),new Vector3(x1,y1,1));
const shape=()=>{
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute([0,0,0,12,0,0,0,12,0],3));
  g.setIndex([0,1,2]);
  g.computeVertexNormals();
  return g;
};

test('the passage cutter interpolates the original UV and color through two cuts, preserving geometry',()=>{
  const stock=shape(),decorated=shape();
  decorated.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,0,1],2));
  decorated.setAttribute('color',new Float32BufferAttribute([1,0,0,0,1,0,0,0,1],3));
  for(const aperture of [bounds(2,2,4,4),bounds(5,-1,6,3)]){
    carve(stock,new Matrix4(),aperture);
    carve(decorated,new Matrix4(),aperture);
  }
  const {position,normal,uv,color}=decorated.attributes;
  assert.deepEqual(position.array,stock.attributes.position.array);
  assert.deepEqual(normal.array,stock.attributes.normal.array);
  assert.deepEqual(decorated.index.array,stock.index.array);
  assert.equal(uv.count,position.count);
  assert.equal(color.count,position.count);
  assert.ok(position.count>3);
  for(let i=0;i<position.count;i++){
    const u=position.getX(i)/12,v=position.getY(i)/12;
    assert.ok(near(uv.getX(i),u)&&near(uv.getY(i),v));
    assert.ok(near(color.getX(i),1-u-v)&&near(color.getY(i),u)&&near(color.getZ(i),v));
  }
});

test('all three fully cut browser pylon cover batches retain their metric texture coordinates and original color',t=>{
  const palette=materials();
  const colors=[palette.light.color.toArray(),palette.hull.color.toArray()];
  for(const fullDetail of [false,true]){
    const root=assembledStation({fullDetail,browserPockets:true});
    let checked=0,marked=0,plain=0;
    root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const {geometry}=mesh,{position}=geometry.attributes;
      const count=position.count,max=geometry.index.array.reduce((a,b)=>Math.max(a,b),0);
      for(const attribute of Object.values(geometry.attributes))assert.ok(attribute.count>max,mesh.name);
      if(mesh.material.name!=='Pylon / engraved access covers')return;
      const {uv,color}=geometry.attributes;
      assert.equal(uv.count,count);
      assert.equal(color.count,count);
      for(let i=0;i<count;i++){
        const values=[color.getX(i),color.getY(i),color.getZ(i)];
        assert.ok(colors.some(rgb=>rgb.every((v,j)=>near(values[j],v))),mesh.name+' altered a pale/titanium color');
        if(near(uv.getX(i),.5)&&near(uv.getY(i),.5)&&colors[0].every((v,j)=>near(values[j],v))){
          plain++;
        }else{
          assert.ok(near(uv.getX(i),.5+position.getZ(i)/128),mesh.name+' lateral UV');
          assert.ok(near(uv.getY(i),.5+position.getY(i)/208),mesh.name+' vertical UV');
          marked++;
        }
      }
      checked++;
    });
    assert.equal(checked,3);
    assert.ok(marked>0&&plain>0);
    t.diagnostic(JSON.stringify({fullDetail,checked,marked,plain}));
  }
});
