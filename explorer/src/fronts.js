import * as T from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import fontData from 'three/examples/fonts/helvetiker_bold.typeface.json' with {type:'json'};
import { box, put } from './parts.js';
import {suites} from './stage.js';

const height = 3.38;
const font = new FontLoader().parse(fontData);
const signShapes = new Map();
const labels = {
  infirmary: 'INFIRMARY',
  security: 'SECURITY',
  cafe: 'REPLIMAT',
  shop: 'PROMENADE SHOP',
};
const creamLetter = new T.MeshBasicMaterial({ color: 0xeaf4ff, name: 'White lettering' });

function plate(g, material, points, z, depth = .012) {
  const shape = new T.Shape(points.map(([x,y]) => new T.Vector2(x,y)));
  return put(g, new T.ExtrudeGeometry(shape, {depth, bevelEnabled:false}), material, 0,0,z);
}

function line(g, material, [x0,y0], [x1,y1], z, width, depth = .014) {
  const beam = box(g, material, (x0+x1)/2, (y0+y1)/2, z,
    Math.hypot(x1-x0,y1-y0), width, depth);
  beam.rotation.z = Math.atan2(y1-y0,x1-x0);
}

function chamfered(x, y, width, h, cut) {
  const [l,r,b,t] = [x-width/2, x+width/2, y-h/2, y+h/2];
  return [[l+cut,b],[r-cut,b],[r,b+cut],[r,t-cut],[r-cut,t],
    [l+cut,t],[l,t-cut],[l,b+cut]];
}

export function letters(g, title, mat, width, y, h, z) {
  if (!signShapes.has(title)) {
    const geometry = new TextGeometry(title, { font, size: 1, depth: .014, curveSegments: 3 });
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    const dimensions = bounds.getSize(new T.Vector3());
    geometry.translate(-(bounds.min.x+bounds.max.x)/2, -(bounds.min.y+bounds.max.y)/2, 0);
    signShapes.set(title,[geometry,dimensions]);
  }
  const [geometry, size] = signShapes.get(title);
  const scale = Math.min(width/size.x,h/size.y);
  put(g, geometry, mat, 0,y,z).scale.set(scale,scale,1);
}

function sign(g, m, title, width, y, lens, label = creamLetter) {
  plate(g,m.charcoal,chamfered(0,y,width+.16,.47,.095),.033,.037);
  plate(g,m.metal,chamfered(0,y,width+.08,.38,.083),.071,.012);
  plate(g,m.glassDark,chamfered(0,y,width,.304,.071),.083,.009);
  letters(g,title,label,width-.21,y,.18,.105);
  for(const side of [-1,1]) {
    const x=side*(width/2-.049);
    line(g,lens,[x-side*.041,y-.106],[x,y-.061],.098,.018);
    line(g,lens,[x,y+.06],[x-side*.041,y+.106],.098,.018);
  }
}

function bayTrim(g, m, x, width, face) {
  const points=chamfered(x,1.66,width,2.30,Math.min(.16,width*.16));
  plate(g,m.charcoal,points,.003,.019);
  for(const [i,[px,py]] of points.entries()) {
    const [nx,ny]=points[(i+1)%points.length];
    line(g,m.metal,[px,py],[nx,ny],.043,.035,.018);
  }
  const inset=chamfered(x,1.63,width*.81,2.09,Math.min(.14,width*.13));
  plate(g,face,inset,.023,.009);
  return points;
}

function buttress(g, m, x, width, direction, inset) {
  const l=x-width/2;
  const r=x+width/2;
  plate(g,m.charcoal,[[l,.11],[r,.11],[r-.025,3.22],[l+.025,3.22]],.005,.019);
  plate(g,m.metal,[[l+.025,.17],[r-.025,.17],[r-.037,3.17],[l+.037,3.17]],.025,.016);
  const top=[x-direction*width*.23,2.96], mid=[x+direction*width*.25,1.88], knee=[x-direction*width*.16,1.39], bottom=[x+direction*width*.23,.30];
  for(const [a,b] of [[top,mid],[mid,knee],[knee,bottom]]) line(g,m.charcoal,a,b,.058,.040,.022);
  if(inset) for(let j=0;j<4;j++) {
    box(g,m.charcoal,x,2.69+j*.038,.063,width*.31,.022,.016);
  }
  box(g,m.bronze,x,.28,.059,width*.64,.049,.027);
}

function accessPanel(g,m,x,y,lens) {
  plate(g,m.charcoal,chamfered(x,y,.168,.281,.03),.077,.026);
  for(let i=0;i<3;i++)box(g,i===0?lens:m.trim,x,y+.061-.051*i,.110,.081,.017,.016);
}

function arch(g,m,rx,base,shoulder,crown) {
  const points=[[-rx,base],[rx,base]];
  for(let i=0;i<=20;i++){
    const theta=(Math.PI*i)/20;
    points.push([rx*Math.cos(theta),shoulder+(crown-shoulder)*Math.sin(theta)]);
  }
  plate(g,m.charcoal,points,.01,.017);
  for(const wing of [-1,1]) {
    const leaf=points.map(([x,y])=>[wing*Math.max(.016,x*.84),y*.94+.04]).filter(([x])=>Math.abs(x)>.0163);
    plate(g,m.wall,[[wing*.016,base+.015],...leaf,[wing*.016,crown*.94+.04]],.031,.013);
    line(g,m.charcoal,[wing*rx*.74,1.37],[wing*.026,1.85],.048,.044);
    line(g,m.bronze,[wing*.033,base+.06],[wing*.033,crown*.90],.055,.032);
  }
  for(const [i,p] of points.entries()) {
    const q=points[(i+1)%points.length];
    line(g,m.bronze,p,q,.072,.071,.028);
  }
}

function cafe(g,m,width){
  const r=1.12,w=width/2;
  const open=[[-r,0],[-r,2.03],[-0.76,2.58],[-0.43,2.71],[0.43,2.71],[0.76,2.58],[r,2.03],[r,0]];
  plate(g,m.wall,[[-w,0],...open,[w,0],[w,height],[-w,height]],-0.14,0.17);
  for(let i=1;i<open.length;i++){
    const a=open[i-1],b=open[i];
    line(g,m.metal,a,b,-0.193,0.222,0.32);
    line(g,m.bronze,a,b,0.025,0.195,0.22);
    line(g,m.amber,a,b,0.124,0.027,0.08);
  }
  for(const side of [-1,1])buttress(g,m,side*(w-0.16),0.245,-side,true);
  sign(g,m,labels.cafe,2.23,3.05,m.teal);
}

function passage(g,m,width,span,isClinic){
  const r=span/2;
  // The two wall skins leave a pocket for the moving leaves.
  for(const side of [-1,1]){
    const x=side*(width/2+r)/2,w=width/2-r;
    for(const z of [-0.042,-0.217]){
      box(g,m.wall,x,height/2,z,w,height,0.084);
      box(g,m.charcoal,x,0.08,z,w,0.16,0.12);
      box(g,m.bronze,x,0.185,z,w,0.03,0.11);
    }
    box(g,m.metal,x,1.47,-0.269,w-0.16,2.17,0.04);
    for(const z of [0.043,-0.29]){
      box(g,m.bronze,side*(r+0.042),1.23,z,0.084,2.46,0.07);
      box(g,isClinic?m.teal:m.amber,side*(r+0.044),1.29,z+(z>0?1:-1)*0.038,0.024,1.78,0.015);
    }
    const px=side*(r+0.59);
    bayTrim(g,m,px,0.67,m.glassDark);
    if(isClinic){
      box(g,m.teal,px,1.86,0.055,0.03,0.51,0.017);
      box(g,m.teal,px,1.86,0.055,0.21,0.031,0.017);
    }else{
      for(let i=0;i<11;i++)box(g,i===8?m.amber:m.bronze,px,0.88+i*0.139,0.066,0.41,0.061,0.037);
    }
    buttress(g,m,side*(width/2-0.17),0.27,-side,true);
  }
  const arc=isClinic?Array.from({length:21},(_,i)=>[r*Math.cos(i*Math.PI/20),2.09+0.54*Math.sin(i*Math.PI/20)]):
    [[r,2.16],[r-0.3,2.52],[-r+0.3,2.52],[-r,2.16]];
  for(const z of [-0.258,-0.084]){
    plate(g,m.wall,[[r,height],...arc,[-r,height]],z,0.084);
    for(let i=1;i<arc.length;i++)line(g,m.bronze,arc[i-1],arc[i],z+0.015,0.102,0.129);
  }
  box(g,m.charcoal,0,3.028,-0.125,width,0.72,0.13);
  box(g,m.metal,0,0.009,-0.123,span+0.058,0.018,0.45);
  accessPanel(g,m,r+0.21,1.38,isClinic?m.teal:m.red);
  sign(g,m,isClinic?labels.infirmary:labels.security,Math.min(width*0.55,2.2),3.06,isClinic?m.teal:m.red);
}

function commercial(g,m,type,width) {
  const centerWidth=Math.min(width*.56,2.43);
  const flank=Math.min(.32,width*.10);
  arch(g,m,centerWidth*.46,.17,2.10,2.67);
  for(const side of [-1,1]){
    buttress(g,m,side*(width/2-flank/2-.035),flank,-side,true);
    const space=(width-centerWidth)/2-flank-.14;
    if(space>.26)bayTrim(g,m,side*(centerWidth/2+space/2),space*.85,
      m.rust);
  }
  if (type!=='utility'){
    for(const side of [-1,1]) {
      const x=side*centerWidth*.235;
      plate(g,m.glassDark,chamfered(x,1.65,centerWidth*.395,.75,.067),.065,.012);
      box(g,m.amber,x,2.01,.078,centerWidth*.31,.023,.020);
      box(g,m.bronze,x,1.24,.079,centerWidth*.34,.043,.021);
    }
    sign(g,m,labels[type],Math.min(width*.70,2.34),3.06,m.amber);
  } else {
    for(let i=0;i<9;i++){
      box(g,m.charcoal,0,1.54+i*.052,.075,centerWidth*.78,.026,.021);
    }
    accessPanel(g,m,centerWidth*.58,1.37,m.amber);
  }
}

// Stage 17 governs placement. The temple and storefront vocabulary follow
// the production-tour portal, Promenade still and early infirmary drawing.
// Vertical dimensions, closed leaves and readable lettering are study choices.
export function facade(mat, type, width) {
  if(!Number.isFinite(width) || width<1.2)throw new RangeError('Facade width must be at least 1.2 m');
  const g=new T.Group();
  g.name=labels[type]||'Promenade utility facade';
  if(type==='cafe'){cafe(g,mat,width);return g;}
  const suite=suites.find(room=>room.id===type);
  if(suite){
    passage(g,mat,width,suite.span,type==='infirmary');
    return g;
  }
  box(g,mat.wall,0,height/2,-.044,width,height,.088);
  box(g,mat.charcoal,0,.074,.024,width,.148,.048);
  box(g,mat.charcoal,0,height-.075,.024,width,.15,.048);
  box(g,mat.bronze,0,height-.156,.034,width,.020,.017);
  box(g,mat.metal,0,.158,.033,width,.034,.019);
  if(['shop','utility'].includes(type))commercial(g,mat,type,width);
  else throw new RangeError('Unknown Promenade facade '+type);
  return g;
}
