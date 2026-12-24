import assert from 'node:assert/strict';
import test from 'node:test';
import {pitEdge,pitRadius,opsFlights} from '../src/ops-fit.js';
import {ops,opsHeight} from '../src/ops-layout.js';

const close=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);

test('the height field follows both curved pit edges and the two flights without crossing a riser at the landing',()=>{
  for(const side of [-1,1]){
    for(let i=1;i<pitEdge.length;i++){
      const [x,z]=pitEdge[i-1],[a,b]=pitEdge[i];
      for(let n=1;n<10;n++){
        const r=x+(a-x)*n/10,t=z+(b-z)*n/10;
        close(pitRadius(t),r);
        close(opsHeight([side*(r-.001),t]),0);
        close(opsHeight([side*(r+.001),t]),ops.wing);
      }
    }
    for(const [a,b,low,high] of opsFlights)for(let n=0;n<=40;n++)
      close(opsHeight([side*.38,a+(b-a)*n/40]),low+(high-low)*n/40);
    for(let n=0;n<=60;n++)close(opsHeight([side*.37,4.35+.8*n/60]),ops.wing);
  }
});
