import {bladeFloors,firstBlade} from './blade-plan.js';
import {bulkGallery,plants} from './service-plan.js';
import {verticalLine} from './stack-lift.js';

// The existing computer, lab, tank and circulation galleries fix four
// elevations. The transfer to the computer gallery is a split Level 18.
// Passenger service ends at 34 (manual p.110). The line to the last two
// plant floors is part of the separate service network (p.96).
export const columnSill=2.21;
export const columnCenters=[-4.10,4.10];
export const columnRecess=.36;
export const hallHalf=1.85;
export const portal=1.80;
export const clearHeight=3.55;
export const mouthRadius=12;
export const adjoinsPlant=key=>['computer','labs','bulk','fuel','air'].includes(key);
const data=[
  'computer',-39.10,-43.60,-48.10,-52.60,-57.84,-62.10,'labs',
  -71.10,-75.60,-80.10,-84.60,bulkGallery.y,-93.10,'fuel',-101.90,-106.40,-111.10,'air'
];
let next=firstBlade+bladeFloors.length;
export const columnFloors=data.map((key,i)=>{
  const number=18+i;
  const plant=typeof key==='string'?plants.find(s=>s.key===key):null;
  const y=plant?plant.y:key;
  const level=plant?.level??next++;
  const gallery=number===23||number===26;
  const bulk=number===30;
  return {number,level,y,plant,gallery,bulk,title:'Lower Core '+number,end:plant||bulk?16.20:mouthRadius};
});
export const columnAt=level=>columnFloors.find(s=>s.level===level);
export const floorOf=number=>columnFloors[number-18];
export const north={x:0,z:-5.80,angle:Math.PI,y:0};
export const south={x:0,z:hallHalf,angle:0,y:0};
export const columnLines=columnCenters.map((x,i)=>{
  const stops=i?columnFloors:columnFloors.slice(0,-2);
  const label=i?'Plant lift':'Core lift';
  const pose={x,y:0,z:-columnSill,angle:0};
  const line=verticalLine(i?0:180,41+i,label,
    s=>label.toUpperCase()+' '+stops[s.index].number,pose,stops);
  line.kind='column';
  line.choices=stops.map(({number})=>{
    const last=stops.at(-1).number;
    const near=[number===last?number-1:number+1,number===18?last:number-1,18,last,25,32,23,26];
    return [...new Set([...near,...stops.map(s=>s.number)])]
      .filter(n=>n!==number).map(n=>n-18);
  });
  return line;
});
export function flowOnDeck(area,[x,z]){
  return !area.plant||Math.abs(x)<area.end&&Math.abs(z)<hallHalf+.02||Math.abs(x)<6.23&&Math.abs(z)<10.12;
}
