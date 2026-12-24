import {Box3,Matrix4,Quaternion,Vector3} from 'three';
import {oreLines,oreRim} from './ore-line-plan.js';
import {rad} from './parts.js';

const bore=oreRim+.025, Y=new Vector3(0,1,0);
const point=coords=>new Vector3(...coords);

function clip(a,b,min,max){
  if(a.y>b.y)[a,b]=[b,a];
  if(a.y>max||b.y<min)return [];
  const y=b.y-a.y;
  const start=a.y>=min?a:a.clone().lerp(b,(min-a.y)/y);
  const end=b.y<=max?b:a.clone().lerp(b,(max-a.y)/y);
  return [start,end];
}

function sleeve(a,b){
  const center=a.clone().lerp(b,.5),direction=b.clone().sub(a);
  const span=direction.length()/2+bore;
  if(span<=bore+1e-8)return [];
  const toWorld=new Matrix4().makeRotationFromQuaternion(
    new Quaternion().setFromUnitVectors(Y,direction.normalize())).setPosition(center);
  const bounds=new Box3(new Vector3(-bore,-span,-bore),new Vector3(bore,span,bore));
  const bearing=Math.atan2(-center.z,center.x)/rad;
  return [[bearing,{bounds,toLocal:toWorld.clone().invert(),region:bounds.clone().applyMatrix4(toWorld)}]];
}

export function oreHullCuts(){
  const result={bridge:[],ring:[],pylon:[]};
  for(const line of oreLines){
    for(let i=1;i<line.points.length;i++){
      const a=line.points[i-1],b=line.points[i];
      if(Math.min(line.axisPoints[i-1][0],line.axisPoints[i][0])<609)continue;
      const A=point(a),B=point(b);
      // The crossover skins are covered by the blade root here. Clip the
      // riser spans to the specific layers, away from any pressure surface.
      const take=(key,min,max)=>{
        const ends=clip(A,B,min,max);
        if(ends.length)result[key].push(...sleeve(...ends));
      };
      take('bridge',-25,-10.2);
      take('bridge',10.2,23.5);
      take('ring',-16,-10);
      take('ring',12.5,19.5);
      if(line.tip.sign<0){
        take('pylon',-.85,.85);
        // Thin continuity plates buried behind the inner docking courses.
        take('ring',-8.15,-4.75);
        take('ring',6.85,9.85);
      }
    }
  }
  return result;
}
