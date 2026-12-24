import {BufferGeometry,Float32BufferAttribute} from 'three';
import {put} from './parts.js';

// The outer shell stays within 130 mm of the specified profile. Recess
// removable cassettes into that shell. The side rails remain the datum.
export function serviceLiner(g,m,length,kind,serial){
  const buffers=new Map();
  function face(mat,a,b,c,d){
    if(!buffers.has(mat))buffers.set(mat,[]);
    buffers.get(mat).push(...a,...b,...c,...a,...c,...d);
  }
  const n=Math.floor(length/3.8)+1,pitch=length/n;
  function across(mat,x0,x1,[a,y],[b,v]){
    face(mat,[x0,y,a],[x1,y,a],[x1,v,b],[x0,v,b]);
  }
  const span=(mat,...edge)=>across(mat,.017,length-.017,...edge);
  const rail=kind==='ring'?m.teal:m.amber;
  for(const s of [-1,1]){
    // The cover folds into a continuous pocket between the side rails.
    span(m.bronze,[.654*s,1.401],[.427*s,1.401]);
    span(m.charcoal,[.654*s,1.40],[.654*s,1.48]);
    span(m.metal,[.427*s,1.401],[.362*s,1.463]);
    span(m.ink,[.362*s,1.463],[.362*s,1.479]);
    span(m.ink,[.651*s,1.18],[.643*s,1.182]);
    span(m.metal,[.643*s,1.234],[.651*s,1.239]);
    span(m.charcoal,[.643*s,1.182],[.643*s,1.234]);
    span(m.brass,[.641*s,1.196],[.641*s,1.208]);
    span(m.ink,[.651*s,.258],[.645*s,.263]);
    span(m.metal,[.645*s,.358],[.651*s,.36]);
    span(m.ink,[.645*s,.263],[.645*s,.358]);
    span(m.bronze,[.642*s,.285],[.642*s,.309]);
    span(m.cream,[.43*s,.002],[.46*s,.002]);
  }
  for(let j=0;j<n;j++){
    const x=pitch*(j+.5),half=pitch*.5-.062;
    // Repeated ceiling service trays with opposed chamfered lips.
    across(m.metal,x-half,x+half,[-.353,1.462],[.353,1.462]);
    for(const s of [-1,1]){
      across(m.bronze,x-half,x+half,[.353*s,1.462],[.353*s,1.482]);
      across(m.charcoal,x-.38,x+.38,[.335*s,1.461],[.135*s,1.461]);
      across(m.luminous,x-.302,x+.302,[.298*s,1.460],[.175*s,1.460]);
      across(m.tile,x-half,x+half,[.09*s,.0015],[.36*s,.0015]);
      const position=(serial+j)%2===0?-s:s;
      const start=x+position*pitch*.25;
      const plane=(mat,u,v,lo,hi,d)=>across(mat,u,v,[s*d,lo],[s*d,hi]);
      const w=Math.min(.52,half*.43);
      plane(m.charcoal,start-w,start+w,.443,1.098,.644);
      for(const q of [-1,1]){
        const u=start+q*w,lo=q<0?.443:1.098;
        face(m.bronze,[u,.443,.644*s],[u,1.098,.644*s],[u,1.098,.653*s],[u,.443,.653*s]);
        across(m.metal,start-w,start+w,[.644*s,lo],[.653*s,lo]);
      }
      plane(m.metal,start-w+.034,start+w-.034,.482,1.066,.642);
      plane(m.wall,start-w+.078,start+w-.078,.536,1.018,.640);
      plane(m.ink,start-w+.115,start+w-.115,.814,.931,.638);
      plane(rail,start-w+.159,start-w+.264,.850,.876,.636);
      for(let k=0;k<3;k++){
        const y=.62+k*.048;
        plane(m.bronze,start-w+.137,start+w-.137,y,y+.018,.638);
      }
    }
    if(j===0)continue;
    const at=j*pitch;
    across(m.ink,at-.046,at+.046,[-.421,1.404],[.421,1.404]);
    for(const u of [at-.046,at+.046]){
      face(m.bronze,[u,1.404,-.41],[u,1.404,.41],[u,1.48,.41],[u,1.48,-.41]);
    }
    for(const s of [-1,1]){
      const z=.642*s;
      across(m.bronze,at-.085,at+.085,[z,.085],[z,1.4]);
      for(const u of [at-.085,at+.085]){
        face(m.charcoal,[u,.085,z],[u,1.40,z],[u,1.40,.654*s],[u,.085,.654*s]);
      }
      across(m.metal,at-.032,at+.032,[.64*s,.12],[.64*s,1.391]);
      across(m.cream,at-.035,at+.035,[.639*s,.28],[.639*s,.375]);
    }
  }
  for(const [material,vertices] of buffers){
    const mesh=new BufferGeometry();
    mesh.setAttribute('position',new Float32BufferAttribute(vertices,3));
    mesh.computeVertexNormals();
    put(g,mesh,material);
  }
}
