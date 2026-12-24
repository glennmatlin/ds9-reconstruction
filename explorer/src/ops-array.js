import {BoxGeometry,CylinderGeometry,ExtrudeGeometry,Shape,Vector2} from 'three';
import {group,put} from './parts.js';

// Dimensions fitted to the five stem and tip pairs in miniature view 6.
// The dish faces away from the office for this alignment. Its absolute
// bearing is uncertain. Heights are above the station's horizontal datum.
// The lower rim repeats every 20 degrees and the roof ports every
// 30. A common 60 degree change keeps all 29 photographed openings
// in register and puts the receivers on the short-link axes.
export const crownTurn=-Math.PI/3;
const turnDegrees=crownTurn*180/Math.PI;
const blades=[
  {label:'Tall',az:110.2,r:4.55,base:124.1,toe:128.26,depth:.69,outline:[
    [3.43,128.12],[5.68,128.12],[8.31,133.86],[5.23,161.70],[3.71,161.70],[3.28,132.1],
  ]},
  {label:'Secondary',az:228.83,r:12.70,base:120.86,toe:123.72,depth:.57,outline:[
    [11.62,123.54],[13.40,123.54],[15.41,128.06],[12.59,145.56],[10.82,145.56],[11.06,128.07],
  ]},
  {label:'Short',az:77.37,r:12.88,base:120.86,toe:122.46,depth:.51,outline:[
    [11.84,122.31],[13.76,122.31],[14.43,123.61],[12.27,131.74],[11.73,131.74],[11.61,124.03],
  ]},
];

function pedestal(g,m,r,y0,y1){
  const foot=put(g,new CylinderGeometry(.74,.98,.47,12),m.dark,r,y0+.117);
  foot.name='Deck socket';
  const inner=put(g,new CylinderGeometry(.48,.62,.32,12),m.bronze,r,y0+.415);
  inner.name='Stem ferrule';
  put(g,new CylinderGeometry(.386,.40,y1-y0-.34,10,true),m.dark,r,(y0+y1+.54)/2).name='Blade stem';
  put(g,new CylinderGeometry(.64,.48,.35,10),m.bronze,r,y1-.22).name='Blade clamp';
}

function blade(parent,m,{label,az,r,base,toe,depth,outline}){
  const g=group(label+' blade assembly',az);
  parent.add(g);
  pedestal(g,m,r,base,toe);
  const shape=points=>new Shape(points.map(([x,y])=>new Vector2(x,y)));
  const relief=(points,thickness,z,mat,name)=>{
    const geo=new ExtrudeGeometry(shape(points),{depth:thickness,bevelEnabled:false});
    put(g,geo,mat,0,0,z).name=name;
  };
  relief(outline,depth,-depth*.5,m.dark,label+' communications blade');
  const cy=.5*(outline[0][1]+outline[3][1]);
  const cx=.5*(outline[2][0]+outline[5][0])*.45+.55*outline[4][0];
  const field=outline.map(([x,y])=>[cx+.941*(x-cx),cy+.982*(y-cy)]);
  for(const side of [-1,1]){
    const face=side*depth*.5;
    relief(field,.082,face-(side===1?.012:.070),m.hull,'Blade face');
    const [a,b]=[outline[2],outline[3]];
    const seam=[[a[0]-.19,a[1]],[b[0]-.19,b[1]-.42],[b[0]-.26,b[1]-.42],[a[0]-.27,a[1]]];
    relief(seam,.084,face-(side===1?.002:.082),m.light,'Blade edge strip');
  }
}

function rod(parent,m,az,r,top,label){
  const g=group(label+' assembly',az);
  parent.add(g);
  put(g,new CylinderGeometry(.67,.85,.42,10),m.bronze,r,124.17).name='Mast socket';
  put(g,new CylinderGeometry(.395,.48,top-124.26,10,true),m.hull,r,(top+124.26)/2).name=label;
  return g;
}

export function buildArray(parent,m){
  for(const spec of blades)blade(parent,m,{...spec,az:spec.az+turnDegrees});
  const mast=rod(parent,m,193.42+turnDegrees,4.75,144.08,'Communications mast');
  put(mast,new CylinderGeometry(.65,.68,6.89,12),m.light,4.75,147.165).name='Mast sleeve';
  put(mast,new CylinderGeometry(.7,.7,.39,12),m.dark,4.75,144.14).name='Sleeve joint';
  const feed=rod(parent,m,320.61+turnDegrees,4.675,140.55,'Antenna feed');
  put(feed,new BoxGeometry(1.13,4.36,1.22),m.dark,4.675,138.61).name='Transponder spine';
  for(const y of [137.35,139.84]){
    const cap=put(feed,new CylinderGeometry(.93,.99,2.72,12),m.hull,4.675,y,1.60);
    cap.rotation.x=Math.PI/2;
    cap.name='Transponder barrel';
    const end=put(feed,new CylinderGeometry(.66,.66,.13,12),m.bronze,4.675,y,3.01);
    end.rotation.x=Math.PI/2;
    end.name='Transponder face';
  }
}
