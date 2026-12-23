import assert from 'node:assert/strict';

// Intersect the real triangles with a datum. Preserve both skins and do
// not connect separate components, including opposite edges of a window.
export function cut(pts,axis,level){
  const hits=[];
  for(let i=0;i<3;i++){
    const a=pts[i],b=pts[(i+1)%3];
    if((a[axis]<level)===(b[axis]<level))continue;
    const t=(level-a[axis])/(b[axis]-a[axis]);
    hits.push(a.map((x,j)=>x+t*(b[j]-x)));
  }
  if(hits.length===2&&hits[0].some((x,i)=>Math.abs(x-hits[1][i])>1e-7))return hits;
  return null;
}

function section(faces,axis,level,group,transform){
  const result={};
  for(const face of faces){
    const key=group(face);
    if(!key)continue;
    const line=cut(face.p,axis,level);
    if(line)(result[key]??=[]).push(line.map(transform));
  }
  return result;
}

function front(face){
  if(!face.name.startsWith('Danube bow / '))return;
  if(face.name.endsWith('Windshield'))return 'glass';
  if(face.mat.endsWith('Coaming'))return 'coaming';
  if(face.name.endsWith('Common recessed visor'))return 'frame';
  if(face.name.endsWith('Continuous shell'))return 'hull';
  return 'fittings';
}
function rays(geometry,eye,height){
  const hit=[];
  for(const [label,lines] of Object.entries(geometry))for(const [[a,b],[c,d]] of lines){
    if((b<height)===(d<height))continue;
    const x=a+(height-b)/(d-b)*(c-a);
    if(x<eye)hit.push({label,x});
  }
  return hit.sort((a,b)=>b.x-a.x);
}

export function cockpit(faces,nose){
  const profiles=[];
  for(const x of [-.87,.87]){
    const geometry=section(faces,0,x,front,([,y,z])=>[nose-y,z]);
    const eye=nose-8.52;
    const checks=[1.24,1.40].map(height=>{
      const first=rays(geometry,eye,height)[0];
      assert.equal(first.label,'glass');
      return {height,eye,first:first.x,distance:eye-first.x};
    });
    const rim=geometry.coaming.flat(1).filter(([x])=>x<1.53);
    const top=Math.max(...rim.map(p=>p[1]));
    const gap=checks[0].height-top;
    assert(gap>0);
    profiles.push({x,geometry,checks,top,gap});
  }
  return profiles;
}
