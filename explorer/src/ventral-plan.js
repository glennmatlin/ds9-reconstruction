import {atRing} from './ring-layout.js';
import {secondarySill} from './port-layout.js';

// The manual specifies four ventral ports and the permitted pod envelope.
// Their orientation and positions in the gaps between holds are fitted.
export const pod={width:12.35,length:20.13,height:11.21};
export const ventralSites=[45,135,225,315].map((theta,i)=>({
  theta,id:'Pod lock '+(i+1),kind:'ventral',halfWidth:10.60,depth:27.65,
  height:13.40,pose:atRing(theta,secondarySill)
}));
