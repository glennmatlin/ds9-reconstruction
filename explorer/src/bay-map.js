import {docked,stair,upperY} from './bay-plan.js';
import {deckGrid} from './deck-grid.js';
import {bayOffset} from './hangar-layout.js';
import {relative} from './ring-layout.js';
import {visitorRadius} from './walk.js';

const ink='#0c141e',floor='#274253',trim='#91a7b0',gold='#f3bc72',cyan='#9ddedc';
const width=370,plotHeight=232,height=280;
const left=-20.85,top=-17.50,right=34.35,bottom=17.50;
const scale=width/(right-left);
const X=x=>(x-left)*scale,Y=z=>(z-top)*scale;
const run=stair.top-stair.x,low=stair.z-stair.half,high=stair.z+stair.half;
const chamber=[-18.75,-16,18.75,16],upperOpening=[-16.35,-13.60,16.35,13.60];
const annex=[18.75,-16,32.50,8],mezzanine=[18.75,-7.50,32.50,-.15];
const slips=[[19.35,-15.55,31.85,-8.05],[19.35,.15,31.85,7.65]];
const moduleCell=[22,-7.15,28.20,-4.35];
const access=[left,bayOffset-2.405,-18.75,bayOffset+2.405];
const rectWalls=([x,z,u,d])=>[
  {x1:x,z1:z,x2:u,z2:z,r:.1},{x1:u,z1:z,x2:u,z2:d,r:.1},
  {x1:u,z1:d,x2:x,z2:d,r:.1},{x1:x,z1:d,x2:x,z2:z,r:.1},
];
const chartWalls=rectWalls([left,top,right,bottom]);

function viewWalls(walls,pose){
  return walls.flatMap(({x1,z1,x2,z2,r})=>{
    const [x,z]=relative(pose,[x1,z1]),[u,d]=relative(pose,[x2,z2]);
    if(Math.max(x,u)<left||Math.min(x,u)>right||Math.max(z,d)<top||Math.min(z,d)>bottom)return [];
    return [{x1:x,z1:z,x2:u,z2:d,r}];
  });
}

function floorSpans(z,upper){
  if(upper){
    const spans=[];
    if(z>=chamber[1]&&z<=chamber[3]){
      if(z<=upperOpening[1]||z>=upperOpening[3])spans.push([chamber[0],chamber[2]]);
      else spans.push([chamber[0],upperOpening[0]],[upperOpening[2],chamber[2]]);
    }
    if(z>=mezzanine[1]&&z<=mezzanine[3]){
      if(z>low&&z<high)spans.push([mezzanine[0],stair.x],[stair.top,mezzanine[2]]);
      else spans.push([mezzanine[0],mezzanine[2]]);
    }
    return spans;
  }
  const spans=[];
  for(const [a,b,c,d] of [chamber,annex,access])if(z>=b&&z<=d)spans.push([a,c]);
  return spans;
}

function paintFloor(ctx,walls,upper){
  // The cropped lower plan has an open entrance to the station circuit.
  // Cap the view for the flood, while drawing only physical collision walls.
  const start=upper?[31.16,-3.83]:[19.94,-3.20];
  const grid=deckGrid([...walls,...chartWalls],start,visitorRadius);
  ctx.fillStyle=floor;
  for(const [row,lo,hi] of grid.spans()){
    const z=row/10;
    for(const [a,b] of floorSpans(z,upper)){
      const x=Math.max(a,lo/10-.05),end=Math.min(b,hi/10+.05);
      if(x<end)ctx.fillRect(X(x),Y(z-.05),scale*(end-x)+.2,.1*scale+.26);
    }
  }
}

function outline(ctx,[x,z,u,d],fill,stroke){
  if(fill){
    ctx.fillStyle=fill;
    ctx.fillRect(X(x),Y(z),scale*(u-x),scale*(d-z));
  }
  ctx.strokeStyle=stroke;ctx.lineWidth=.9;
  ctx.beginPath();ctx.moveTo(X(x),Y(z));ctx.lineTo(X(u),Y(z));
  ctx.lineTo(X(u),Y(d));ctx.lineTo(X(x),Y(d));ctx.closePath();ctx.stroke();
}

function stairPlan(ctx,upper){
  outline(ctx,[stair.x,low,stair.top,high],upper?'#242d29':'#4b432f','#ab8958');
  ctx.strokeStyle='#b99562';ctx.lineWidth=.66;ctx.beginPath();
  for(let i=1;i<12;i++){
    const x=X(stair.x+i*run/12);
    ctx.moveTo(x,Y(low));ctx.lineTo(x,Y(high));
  }
  ctx.stroke();
  const x=X(upper?stair.x+.82:stair.top-.82),z=Y(stair.z),end=upper?x+5:x-5;
  ctx.strokeStyle=gold;ctx.lineWidth=1.4;ctx.beginPath();
  ctx.moveTo(X(upper?stair.top-.79:stair.x+.79),z);ctx.lineTo(x,z);
  ctx.lineTo(end,z-3);ctx.moveTo(x,z);ctx.lineTo(end,z+3);ctx.stroke();
}

function background(ctx,localWalls,upper){
  ctx.fillStyle=ink;ctx.fillRect(0,0,width,height);
  paintFloor(ctx,localWalls,upper);
  ctx.lineWidth=.55;ctx.strokeStyle='#425a684f';ctx.beginPath();
  for(let x=-20;x<=34;x+=2){ctx.moveTo(X(x),0);ctx.lineTo(X(x),plotHeight);}
  for(let z=-16;z<=16;z+=2){ctx.moveTo(0,Y(z));ctx.lineTo(width,Y(z));}
  ctx.stroke();
  if(upper)outline(ctx,upperOpening,undefined,'#385364');
  else{
    for(const slip of slips)outline(ctx,slip,'#5f86903d','#5f8690');
    outline(ctx,moduleCell,'#826d904a','#826d90');
  }
  stairPlan(ctx,upper);
  ctx.save();ctx.beginPath();
  for(const [x,z,u,d] of upper?[chamber,mezzanine]:[chamber,annex,access]){
    const pad=.22;
    ctx.rect(X(x-pad),Y(z-pad),(u-x+2*pad)*scale,(d-z+2*pad)*scale);
  }
  ctx.clip();ctx.strokeStyle=trim;ctx.lineCap='round';
  for(const {x1,z1,x2,z2,r} of localWalls){
    ctx.lineWidth=Math.max(.85,1.8*r*scale);
    ctx.beginPath();ctx.moveTo(X(x1),Y(z1));ctx.lineTo(X(x2),Y(z2));ctx.stroke();
  }
  ctx.restore();
}

const groundLabels=[
  [-16.3,bayOffset,'Ring entry'],[-5.75,-14.75,'Flight deck'],[25.60,-11.80,'Shuttle 1'],
  [25.60,3.90,'Shuttle 2'],[25.10,-5.75,'Module cell'],[24.3,-3.16,'Service aisle'],[25.24,.83,'Stair up'],
];
const upperLabels=[
  [-2.50,-14.83,'Perimeter gallery'],[25.62,-5.02,'Mezzanine'],
  [25.24,.88,'Stair down'],[0,.55,'Lift opening'],
];

function labels(ctx,places,[x,z]){
  const reserved=[[275,plotHeight-20,365,plotHeight],[X(x)-11,Y(z)-12,X(x)+11,Y(z)+12]];
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 10px system-ui';
  for(const [u,v,title] of places){
    const w=ctx.measureText(title).width+8,cx=Math.max(w/2+3,Math.min(width-3-w/2,X(u)));
    for(const offset of [0,-14,14]){
      const cy=Y(v)+offset,box=[cx-w/2,cy-7,cx+w/2,cy+7];
      if(box[1]<2||box[3]>plotHeight-2||
        reserved.some(([a,b,c,d])=>a<box[2]+2&&c>box[0]-2&&b<box[3]+2&&d>box[1]-2))continue;
      ctx.fillStyle='#0c141ee8';ctx.fillRect(box[0],box[1],w,14);
      ctx.fillStyle='#e9eef2';ctx.fillText(title,cx,cy);
      reserved.push(box);
      break;
    }
  }
}

function footer(ctx,letter,upper){
  ctx.fillStyle=ink;ctx.fillRect(0,plotHeight,width,height-plotHeight);
  ctx.fillStyle='#536471';ctx.fillRect(0,plotHeight,width,1);
  ctx.textBaseline='middle';ctx.textAlign='left';
  ctx.font='600 12px system-ui';ctx.fillStyle=cyan;
  ctx.fillText('Bay '+letter+'   ·   '+(upper?'Upper gallery':'Ground deck'),16,plotHeight+15);
  ctx.fillStyle='#a7bfce';ctx.font='11px system-ui';
  ctx.fillText(upper?'+'+upperY.toFixed(2)+' m above the ground deck':'Stairs rise to the service mezzanine',16,plotHeight+33);
  ctx.textAlign='right';ctx.fillStyle=gold;
  ctx.fillText(upper?'2.4 m balcony':'Shuttle and module annex',354,plotHeight+33);
}

export function bayMap(landing,walls,upper){
  const {letter,pose}=landing;
  const localWalls=viewWalls(walls,pose);
  const layer=document.createElement('canvas');
  layer.width=2*width;layer.height=2*height;
  const context=layer.getContext('2d');
  context.save();context.scale(2,2);background(context,localWalls,upper);context.restore();
  const places=upper?upperLabels:[...groundLabels,
    [0,0,docked(letter)?'Runabout':'Lift pit'],...(docked(letter)?[[-6.16,9,'Boarding bridge']]:[])];
  return (canvas,walk)=>{
    if(canvas.width!==layer.width||canvas.height!==layer.height){
      canvas.width=layer.width;canvas.height=layer.height;
    }
    canvas.dataset.plotHeight=String(plotHeight*2);
    canvas.dataset.pixelsPerMeter=String(scale*2);
    const point=relative(pose,walk.point),ctx=canvas.getContext('2d');
    ctx.drawImage(layer,0,0);
    ctx.save();ctx.scale(2,2);
    labels(ctx,places,point);
    ctx.fillStyle=gold;ctx.textAlign='right';ctx.textBaseline='middle';ctx.font='11px system-ui';
    ctx.fillRect(355-scale*5,plotHeight-9,scale*5,1.5);
    ctx.fillText('5 m',350-scale*5,plotHeight-8);
    footer(ctx,letter,upper);
    ctx.translate(X(point[0]),Y(point[1]));ctx.rotate(pose.angle-walk.heading);
    ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(6,7);ctx.lineTo(0,4);ctx.lineTo(-6,7);ctx.closePath();
    ctx.strokeStyle=ink;ctx.lineWidth=2.6;ctx.stroke();ctx.fillStyle=gold;ctx.fill();ctx.restore();
  };
}
