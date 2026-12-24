import * as T from 'three';
import {deck} from './ring-layout.js';

const light='#f9e9c8',amber='#f0ae5a',aqua='#78e7dc',ink='#0c161f',line='#425264';
export function routeDisplay(cab,lineInfo){
  const {stops:stations,id}=lineInfo;
  const blade=lineInfo.kind==='blade';
  if(typeof document==='undefined')return ()=>{};
  const surface=document.createElement('canvas');
  surface.width=924;surface.height=854;
  const g=surface.getContext('2d',{alpha:false});
  const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;
  const display=new T.Mesh(new T.PlaneGeometry(blade?1.49:1.421,blade?1.42:1.314),new T.MeshBasicMaterial({map,toneMapped:false}));
  display.position.set(0,blade?1.48:1.55,-1.038);display.name='Lift route screen';display.visible=false;
  // Hidden meshes still take ray hits. The blade screen only sits in front
  // of the physical selector while a rider is traveling.
  if(!blade)cab.add(display);
  function title(x,y,text,size,color=light,align='left'){
    g.font='600 '+size+'px system-ui';g.textAlign=align;g.fillStyle=color;g.fillText(text,x,y);
  }
  function trace(a,b,width,color){
    g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  function circle(x,y,r,color,fill=false,width=5){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);
    if(fill){g.fillStyle=color;g.fill();}else{g.lineWidth=width;g.strokeStyle=color;g.stroke();}
  }
  const central=lineInfo.kind==='service',housing=lineInfo.kind==='housing';
  const radius=({x,z})=>Math.hypot(x,z);
  const high=housing?Math.max(...stations.map(s=>s.center.y)):0;
  const low=housing?Math.min(...stations.map(s=>s.center.y)):0;
  const origin=radius(stations[0].center);
  const bladeR=blade?stations.map(s=>radius(s.center)):[];
  const bladeY=blade?stations.map(s=>s.center.y):[];
  const bladeX0=Math.min(...bladeR),bladeWidth=Math.max(1,Math.max(...bladeR)-bladeX0);
  const bladeY1=Math.max(...bladeY),bladeHeight=Math.max(1,bladeY1-Math.min(...bladeY));
  const chart=f=>T.MathUtils.clamp(f,0,1);
  const X=pose=>blade?145+639*chart((radius(pose)-bladeX0)/bladeWidth):
    housing?388+(radius(pose)-origin)*9.22:central?92+radius(pose)*9.22:
    id?117+(radius(pose)-98)*1.20:108+(pose.x-104)*1.174-pose.z*.373;
  const levels=housing?stations.map(s=>s.center.y).sort((a,b)=>b-a):[];
  function floorY(y){
    // Keep the close pairs beside the long neck distinguishable on the schematic.
    if(high-low>40){
      const i=levels.findIndex((h,n)=>n>0&&y>=h);
      if(i<1)return 542;
      const t=(levels[i-1]-y)/(levels[i-1]-levels[i]);
      return 304+238*(i-1+t)/(levels.length-1);
    }
    return 304+(high-y)*238/Math.max(1,high-low);
  }
  const Y=({y})=>blade?290+279*chart((bladeY1-y)/bladeHeight):housing?floorY(y):
    central?281-(y+deck)*1.79:id?427-(y+deck)*.30:488-(y+4.4)*3.952;
  function track(legs,width,color){
    for(const {start,end,sample} of legs){
      let a=start;
      const count=sample?34:1;
      for(let i=1;i<=count;i++){
        const b=sample?sample(i/count):end;
        trace([X(a),Y(a)],[X(b),Y(b)],width,color);a=b;
      }
    }
  }
  const branches=blade?[]:housing?stations.slice(1).map(s=>s.index):central?[1,2,3]:id?[1,2]:[];
  const spines=branches.map(i=>lineInfo.route(0,i,false).legs);
  let lastTrip,lastPercent;
  return (pose,trip)=>{
    display.visible=!!trip?.rider&&!trip.arrived;
    if(blade){
      if(display.visible&&!display.parent)cab.add(display);
      else if(!display.visible&&display.parent)display.removeFromParent();
    }
    if(!display.visible)return;
    const percent=Math.round(trip.progress*100);
    if(blade&&lastTrip===trip&&lastPercent===percent)return;
    lastTrip=trip;lastPercent=percent;
    const destination=stations[trip.to];
    g.fillStyle=ink;g.fillRect(0,0,924,854);
    const sign=typeof lineInfo.sign==='function'?lineInfo.sign(destination):lineInfo.sign;
    title(60,79,sign,31,aqua);
    title(865,79,percent+'%',36,amber,'right');
    title(60,172,destination.name.toUpperCase(),Math.min(74,1140/destination.name.length));
    for(let i=0;i<36;i++){
      g.fillStyle=i<36*trip.progress?amber:line;g.fillRect(61+i*22.6,209,17,22);
    }
    for(let i=0;i<=12;i++)trace([84+63*i,269],[84+63*i,584],1,line);
    for(const y of [301,361,421,481,541])trace([64,y],[859,y],1,line);
    if(blade){
      const terminal=stations[0].center;
      title(X(terminal),Y(terminal)-13,'42 TERMINAL',18,aqua,'center');
    }else if(housing){
      for(const legs of spines)track(legs,13,line);
      for(const s of stations)title(X(s.center)+32,Y(s.center)+9,s.name.toUpperCase(),24,
        s.index===trip.to?amber:light);
    }else if(central){
      for(const legs of spines)track(legs,13,line);
      for(const s of stations){
        title(X(s.center)+(s.index?30:-30),Y(s.center)+9,s.name.toUpperCase(),24,
          s.index===trip.to?amber:light,s.index?'left':'right');
      }
    }else if(id){
      for(const legs of spines)track(legs,13,line);
      for(const s of stations){
        const x=X(s.center),y=Y(s.center);
        title(x-(s.index?26:0),s.index?y+9:y-33,['DECK 7','UPPER','LOWER'][s.index],24,
          s.index===trip.to?amber:light,s.index?'right':'center');
      }
    }else{
      const names=['GATE','CORE','HABITAT','DOCKING'];
      for(const s of stations){
        const x=X(s.center),y=Y(s.center),small=s.index===0;
        trace([x,y],[x,488],11,line);
        title(x,small?276:546,names[s.index],24,s.index===trip.to?amber:light,'center');
      }
      trace([X(stations[0].center),488],[X(stations[3].center),488],11,line);
    }
    track(trip.legs,6,aqua);
    for(const s of stations){
      const x=X(s.center),y=Y(s.center);
      if(blade){
        circle(x,y,s.index===trip.to?8:3,s.index===trip.to?amber:light,true);
      }else{
        circle(x,y,12,s.index===trip.to?amber:light,true);
        circle(x,y,6,ink,true);
      }
    }
    circle(X(pose),Y(pose),22,amber);circle(X(pose),Y(pose),11,amber,true);
    trace([60,635],[862,635],2,line);
    const stats=[['RADIUS',Math.hypot(pose.x,pose.z)],['HEIGHT',pose.y+deck],['REMAINING',(1-trip.progress)*trip.total]];
    for(const [i,[name,n]] of stats.entries()){
      title(62+281*i,702,name,24,aqua);
      title(62+281*i,784,Math.round(n)+' M',53,light);
    }
    map.needsUpdate=true;
  };
}
