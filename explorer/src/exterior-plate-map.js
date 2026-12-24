// The upper three stamped courses continue over the glazing in both
// photographs. Keep the low, plain return and the locations of the strap joints.
import {habitatStamps,plateMap} from './habitat-plate-map.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const byte=x=>Math.max(0,Math.min(255,Math.round(x)));

// The hub and the view from below show the same three courses. The upper
// sockets read as dark apertures, the two lower courses have a rolled lip.
// Relief stays in the coating and shares the original transparent centers.
function emboss(stamp,u,v,edge,tone,relief){
  const {x,row,sequence}=stamp;
  const r=Math.hypot(u,v);
  const seed=x*.71+row*1.62;
  const variation=Math.sin(seed)*.074+Math.cos(3.1*seed)*.044;
  const seat=clamp((.28-edge)/.20);
  const corner=clamp((.41-edge)/.19);
  const roll=clamp(1-Math.abs(edge-.235)/.17);
  const surround=clamp((r-.43)/.20);
  const width=row===3?.57:.74;
  const boss=clamp(1-Math.abs(r-width)/.20);
  const well=clamp(1-Math.abs(r-width-.245)/.14);
  const radius=clamp((1.41-r)/.48);
  // The pale rims break into short patches on both sides. Vary the finish
  // in local plate coordinates so highlights still follow the inspection light.
  const grain=Math.sin(6.7*u+seed)*Math.cos(7.6*v-3*seed);
  const rubbed=clamp(.58+.27*grain+.21*Math.cos(2.8*u-1.65*v+seed));
  const field=tone*(.965+variation-.18*corner-.12*seat);
  const edgeWear=roll*(28+rubbed*35);
  const rim=boss*surround*(row===3?12:35+32*rubbed);
  const dirt=well*(28+11*sequence)+radius*(12-10*grain);
  const value=field+edgeWear+rim-dirt;
  const slope=relief+30+12*variation-108*seat-29*corner+14*roll;
  const socket=relief+36*boss-48*well;
  const depth=slope*(1-radius)+socket*radius;
  const amount=clamp((r-.42)/.12);
  return [byte(tone+(value-tone)*amount),byte(relief+(depth-relief)*amount)];
}

export function exteriorPlateMap({raised=true}={}){
  const {width,height,tone,heightField}=plateMap();
  const lensMask=new Uint8Array(width*height);
  const dx=150/width,dy=26.4/height;
  // Thinner bright lips and wider dark wells read independently at the
  // full-size plate pitch. A visible socket need not be a lit window.
  for(const stamp of habitatStamps()){
    const {x,y,halfHeight,sequence}=stamp;
    const x0=Math.floor((x-2.04)/dx),x1=Math.ceil((x+2.04)/dx);
    const y0=Math.floor((y+13.2-halfHeight)/dy),y1=Math.ceil((y+13.2+halfHeight)/dy);
    for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
      const u=(i+.5)*dx-x,v=(j+.5)*dy-y-13.2;
      const edge=Math.min(2.04-Math.abs(u),halfHeight-Math.abs(v)-.085);
      if(edge<0)continue;
      const k=j*width+i,r=Math.hypot(u,v);
      const worn=clamp(1-Math.abs(edge-.22)/.12);
      const joint=clamp((.19-edge)/.11);
      const field=tone[k]*(.92+(sequence-1)*.069);
      tone[k]=byte(field*(1-.47*joint)+worn*25);
      heightField[k]=byte(heightField[k]+17*worn-9*joint);
      if(r<=1.04){
        const outside=clamp((1.04-r)/.23);
        const lip=clamp(1-Math.abs(r-.70)/.13);
        const cup=clamp((.67-r)/.13);
        const center=clamp((.345-r)/.093);
        const enamel=184+18*(sequence-1);
        const value=enamel*(1-.49*outside+.74*lip-.37*cup)+center*[136,45,177][sequence];
        const dz=185-42*outside+78*lip-104*cup+147*center;
        const mix=clamp((1.04-r)/.10);
        tone[k]=byte(tone[k]*(1-mix)+value*mix);
        heightField[k]=byte(heightField[k]*(1-mix)+dz*mix);
        lensMask[k]=byte(255*clamp((.42-r)/.14));
      }
      if(raised)[tone[k],heightField[k]]=emboss(stamp,u,v,edge,tone[k],heightField[k]);
    }
  }
  return {width,height,tone,heightField,lensMask};
}

// Fold the solid stamped groups down to their surrounding metal. The original
// lens and glazing relief stay in the source field.
export function solidPlateRelief({width,height,heightField}){
  const result=heightField.slice(),groups=[];
  for(const stamp of habitatStamps()){
    const start=Math.round((stamp.x-2.04)*1e9)/1e9,end=Math.round((stamp.x+2.04)*1e9)/1e9;
    const previous=groups.at(-1);
    if(previous?.row===stamp.row&&Math.abs(start-previous.end)<1e-7)previous.end=end;
    else groups.push({row:stamp.row,start,end,bottom:stamp.y-stamp.halfHeight,top:stamp.y+stamp.halfHeight});
  }
  const dx=150/width,dz=26.4/height;
  for(const {start,end,bottom,top} of groups){
    for(let i=Math.floor(start/dx);i<Math.ceil(end/dx);i++){
      const x=(i+.5)*dx;
      // Keep the existing strap finish and its adjacent bilinear footprint.
      const fade=clamp((Math.abs(x-100)-4.2)/.60);
      for(let j=Math.floor((bottom+13.2)/dz);j<Math.ceil((top+13.2)/dz);j++){
        const z=(j+.5)*dz-13.2;
        const inset=Math.min(x-start,end-x,z-bottom-.085,top-z-.085);
        if(inset<=0||inset>=.82)continue;
        const k=j*width+i,ceiling=Math.floor(50.5+252*inset);
        result[k]=heightField[k]-Math.round(Math.max(0,heightField[k]-ceiling)*fade);
      }
    }
  }
  return result;
}
