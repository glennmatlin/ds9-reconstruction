import {box,group,batch} from './parts.js';
import {letters} from './fronts.js';
import {frame,landing,names,service,wardLevel} from './transport.js';

// Two inset panels travel with the cabin doors. The diagram shares the
// cabin's coordinates, so it follows the horizontal run and the two shafts.
export function cabinDisplay(leaves,m,bank,initial){
  function face(leaf,name){
    const screen=group(name);
    screen.rotation.y=Math.PI;
    screen.position.set(0,1.62,-0.06);
    leaf.add(screen);
    return screen;
  }
  const map=face(leaves[1],'Lift section'),readout=face(leaves[0],'Destination');
  for(const screen of [map,readout]){
    const trim=group('Bezel');
    box(trim,m.bronze,0,0,0,0.712,0.47,0.022);
    box(trim,m.charcoal,0,0,0.011,0.679,0.445,0.014);
    box(trim,m.glassDark,0,0,0.021,0.64,0.408,0.007);
    for(const side of [-1,1]){
      box(trim,m.brass,0,side*0.205,0.026,0.64,0.006,0.006);
      for(let i=-2;i<3;i++)box(trim,m.bronze,side*0.312,i*0.064,0.028,0.008,0.038,0.008);
    }
    screen.add(batch(trim));
  }
  const a=landing(0,bank),b=landing(3,bank);
  const x=p=>-0.215+0.43*(p.z-a.z)/(b.z-a.z);
  const y=p=>-.108+(p.y+frame.deck-41.8)*.00378;
  const print=group('Section markings');
  box(print,m.brass,0,-.108,0.029,0.436,0.009,0.005);
  for(const p of [bank?a:landing(1),b]){
    box(print,m.brass,x(p),(y(p)-.108)/2,0.029,0.008,y(p)+.112,0.005);
  }
  for(const p of [a,b])box(print,m.amber,x(p),y(p),0.035,0.027,0.017,0.007);
  if(!bank)box(print,m.luminous,x(a),y(landing(1)),0.038,0.019,0.009,0.005);
  if(bank){
    const h=y(landing(wardLevel,1));
    box(print,m.brass,x(a),(h-.108)/2,.029,.008,-.108-h,.005);
    box(print,m.luminous,x(a),h,.035,.024,.014,.007);
    const label=group('Wardroom level');print.add(label);label.position.x=-.125;
    letters(label,'13',m.trim,.073,h,.031,.025);
  }
  for(const [title,dx,dy] of [['OPS',0.12,0.136],['PROM',-0.202,-0.043]]){
    const label=group(title);print.add(label);label.position.x=dx;
    letters(label,title,m.trim,0.157,dy,0.031,0.033);
  }
  for(let i=bank?4:0;i<11;i++)box(print,m.bronze,i*0.043-0.215,-0.161,0.03,0.004,0.016,0.005);
  map.add(batch(print));
  const cursor=box(map,m.teal,x(landing(initial,bank)),y(landing(initial,bank)),0.042,0.037,0.036,0.008);
  const title=group('Route marks');
  letters(title,bank?'LIFT B':'LIFT A',m.amber,0.29,0.126,0.041,0.031);
  for(let i=-10;i<=10;i++)box(title,m.metal,i*0.024,-0.138,0.03,0.005,0.026,0.005);
  readout.add(batch(title));
  const bar=box(readout,m.teal,0,-0.103,0.031,0.49,0.017,0.008);
  const lines=service(bank).map(level=>{
    const type=group('Floor legend');
    letters(type,names[level].toUpperCase(),m.luminous,0.475,0.017,0.067,0.034);
    const label=batch(type);
    label.visible=level===initial;
    readout.add(label);
    return {level,label};
  });
  return (pose,level,progress)=>{
    cursor.position.set(x(pose),y(pose),0.042);
    for(const line of lines)line.label.visible=line.level===level;
    bar.position.x=0.245*(progress-1);
    bar.scale.x=0.49*Math.max(0.001,progress);
  };
}
