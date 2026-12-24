import assert from 'node:assert/strict';
import test from 'node:test';
import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';




// Sample the actual recessed carrier on both ends of this chord. Each blade
// extends 12 cm into the side rails, just beyond the visible floor.
function carrierHeight(sill,steps,x,z){
  const p=sill.geometry.attributes.position;
  const start=4*(steps+1)*2; // Outer and inner floor vertices on the fifth strip.
  for(let i=0;i<steps;i++){
    const a=start+2*i,b=a+2;
    const ax=p.getX(a),az=p.getZ(a),bx=p.getX(b),bz=p.getZ(b);
    const det=ax*bz-az*bx,u=(x*bz-z*bx)/det,v=(z*ax-x*az)/det;
    if(u<-.0001||v<-.0001)continue;
    const t=v/(u+v),r=(u+v)*Math.hypot(ax,az);
    const side=(r-655.25)/(669.24-655.25);
    const y=k=>p.getY(k)*side+p.getY(k+1)*(1-side);
    return y(a)*(1-t)+y(b)*t;
  }
  throw Error('Vent blade projects outside its supporting sill');
}

test('the curved sill carries folded blades in seven panels and six per shoulder',()=>{
  const ring=buildDocking(materials());
  const sections=ring.children.filter(o=>o.name.startsWith('Docking ring hull section '));
  assert.equal(sections.length,12);
  let panels=0;
  for(const [i,section] of sections.entries()){
    const crown=section.getObjectByName('Dorsal ventilation');
    const sill=crown.getObjectByName('Ventilation sill');
    const grates=crown.children.filter(o=>o.name.startsWith('Louvres '));
    assert.equal(grates.length,[6,7,7,6][i%4]);
    panels+=grates.length;
    for(const grate of grates){
      const g=grate.geometry,p=g.attributes.position;
      assert.equal(g.index.count,19*12);
      for(let k=0;k<p.count;k+=8){
        for(const [base,tip,end] of [[k,k+3,k+7],[k+1,k+2,k+6]]){
          const offset=j=>p.getY(j)-carrierHeight(sill,grates.length*3,p.getX(j),p.getZ(j));
          for(const [j,expected] of [[base,-.05],[tip,.438],[end,-.05]]){
            assert.ok(Math.abs(offset(j)-expected)<.0002,'fold moved off its measured seat');
          }
          assert.ok(offset(base)<0&&offset(end)<0,'a blade foot misses the sill');
          assert.ok(offset(tip)>.40&&offset(tip)<.45,'crest outside the recessed frame');
        }
      }
    }
  }
  assert.equal(panels,78);
});
