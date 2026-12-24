import {Shape,ShapeGeometry,Vector2} from 'three';
import {batch,box,group,put} from './parts.js';
import {letters} from './fronts.js';

const pylon={
  columns:7,rows:6,pitchX:.205,pitchY:.193,top:1.963,buttonW:.179,buttonH:.166,
  faceW:.150,faceH:.134,lightX:.064,lightY:.045,digitScale:1,footerY:.774,
};
const column={
  columns:5,rows:4,pitchX:.247,pitchY:.237,top:1.942,buttonW:.209,buttonH:.188,
  faceW:.182,faceH:.155,lightX:.075,lightY:.053,digitScale:1.15,footerY:1.004,
};
const front=-1.065,ledZ=-1.054;
const templates=new WeakMap();
const layout=line=>line?.kind==='column'?column:pylon;
const count=line=>layout(line)===column?line.stops.length:42;
const stopNumber=stop=>Number(stop.name.slice('Level '.length));

function position(slot,plan){
  const {columns,pitchX,pitchY,top}=plan;
  return {x:(slot%columns-(columns-1)/2)*pitchX,y:top-Math.floor(slot/columns)*pitchY,z:front};
}

export function bladeButton(index,line){
  const plan=layout(line),slot=plan===column?index:(index||42)-1;
  return {number:plan===column?stopNumber(line.stops[index]):slot+1,...position(slot,plan)};
}

export function bladeButtonHit(x,y,z,line){
  // Accept the raised key face and label, excluding the recessed bezel.
  if(z<front-.007||z>front+.018)return -1;
  const plan=layout(line);
  const {columns,rows,pitchX,pitchY,top,faceW,faceH}=plan;
  const col=Math.round(x/pitchX)+(columns-1)/2,row=Math.round((top-y)/pitchY);
  if(col<0||col>=columns||row<0||row>=rows)return -1;
  const slot=columns*row+col;
  if(slot>=count(line))return -1;
  const key=position(slot,plan);
  if(Math.abs(x-key.x)>faceW/2+.0001||Math.abs(y-key.y)>faceH/2+.0001)return -1;
  return plan===column?slot:(slot+1)%42;
}

const segments=[
  [0,.036,.031,.007],[.017,.018,.007,.028],[.017,-.018,.007,.028],
  [0,-.036,.031,.007],[-.017,-.018,.007,.028],[-.017,.018,.007,.028],[0,0,.031,.007]
];
const glyphs=['012345','12','01346','01236','1256','02356','023456','012','0123456','012356']
  .map(digit=>new ShapeGeometry([...digit].map(i=>{
    const [x,y,w,h]=segments[Number(i)],l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,k=.002;
    return new Shape([[l+k,b],[r-k,b],[r,b+k],[r,t-k],[r-k,t],[l+k,t],[l,t-k],[l,b+k]]
      .map(point=>new Vector2(...point)));
  })));

function template(m,line){
  if(!templates.has(m))templates.set(m,new Map());
  const cache=templates.get(m),plan=layout(line),size=count(line),isColumn=plan===column;
  const key=isColumn?line.stops.map(stop=>stop.name).join('/'):'pylon';
  if(cache.has(key))return cache.get(key);
  const g=group(isColumn?'Lower Core deck selector':'Blade deck selector');
  const {columns,rows,buttonW,buttonH,faceW,faceH,lightX,lightY,digitScale,footerY}=plan;
  box(g,m.bronze,0,1.46,-1.186,1.551,1.563,.106);
  box(g,m.charcoal,0,1.46,-1.127,1.463,1.459,.028);
  box(g,m.metal,0,2.136,-1.106,1.342,.109,.027);
  letters(g,isColumn?'LOWER CORE':'PYLON DECKS',m.trim,.72,2.136,.081,-1.09);
  const footer=isColumn?'LEVELS '+stopNumber(line.stops[0])+'-'+stopNumber(line.stops.at(-1)):'42 TERMINAL';
  letters(g,footer,m.trim,.66,footerY,.062,-1.105);
  for(let slot=0;slot<columns*rows;slot++){
    const {x,y}=position(slot,plan),active=slot<size;
    const terminal=!isColumn&&slot===41;
    box(g,m.metal,x,y,-1.111,buttonW,buttonH,.056);
    box(g,active?(terminal?m.bronze:m.wall):m.charcoal,x,y,-1.081,faceW,faceH,.027);
    if(!active)continue;
    const number=isColumn?stopNumber(line.stops[slot]):slot+1,text=String(number);
    for(let n=0;n<text.length;n++){
      const u=x-.013+(n-(text.length-1)/2)*.044*digitScale;
      put(g,glyphs[Number(text[n])],m.charcoal,u,y,-1.066).scale.set(digitScale,digitScale,1);
    }
    box(g,m.glassDark,x+lightX,y+lightY,-1.066,.021,.021,.012);
  }
  const built=batch(g);
  cache.set(key,built);
  return built;
}

export function bladePanel(cabin,m,line){
  cabin.add(template(m,line).clone());
  const plan=layout(line),light=box(cabin,m.teal,0,0,ledZ,.017,.017,.008);
  light.name=plan===column?'Selected column deck indicator':'Selected blade deck indicator';
  return (index,trip)=>{
    light.visible=!!trip?.rider;
    if(!light.visible)return;
    const {x,y}=bladeButton(index,line);
    light.position.set(x+plan.lightX,y+plan.lightY,ledZ);
  };
}
