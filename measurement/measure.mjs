import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const degrees=x=>x*180/Math.PI;

export function project(c,p) {
  const [x,y,z]=c.axes.map(d=>d.reduce((s,n,i)=>s+n*(p[i]-c.eye[i]),0));
  assert(z<0);
  const [w,h]=c.reference.dimensions;
  return [w*(.5-c.shift[0]-x/z*c.lens/36),h/2+w*(c.shift[1]+y/z*c.lens/36)];
}

export function measureCamera(c) {
  const {fit,held_out:held}=c.reference;
  const computed=row=>project(c,row.point);
  const rms=rows=>Math.sqrt(rows.reduce((sum,r)=>{
    const [x,y]=computed(r);
    assert(Math.hypot(x-r.projected[0],y-r.projected[1])<.002);
    return sum+(x-r.observed[0])**2+(y-r.observed[1])**2;
  },0)/rows.length);
  return {fit:rms(fit),held:rms(held),heldPoints:held.map(r=>r.label)};
}

// Trace the centre of the third pane between the two mullions. Skip any
// scan line where the dark area has merged with the neighbouring pane.
export function scanPane(luma,w,roi,threshold) {
  const {top,bottom,seed,minWidth,maxWidth}=roi;
  const rows=[];
  for(let y=top;y<=bottom;y++){
    const x=Math.round(seed[0]+(y-top)*seed[1]);
    const dark=u=>u>=0&&u<w&&luma[w*y+u]<threshold;
    if(!dark(x))continue;
    let l=x,r=x;
    while(dark(l-1))l--;
    while(dark(r+1))r++;
    if(r-l>=minWidth&&r-l<=maxWidth)rows.push([y,(l+r)/2]);
  }
  assert(rows.length>=.7*(bottom-top+1),'Pane edge is not isolated');
  const mean=i=>rows.reduce((s,p)=>s+p[i],0)/rows.length;
  const x=mean(1),y=mean(0);
  const slope=rows.reduce((s,[v,u])=>s+(u-x)*(v-y),0)/rows.reduce((s,[v])=>s+(v-y)**2,0);
  const line=v=>x+slope*(v-y);
  const rms=Math.sqrt(rows.reduce((s,[v,u])=>s+(line(v)-u)**2,0)/rows.length);
  return {threshold,n:rows.length,from:[line(top),top],to:[line(bottom),bottom],
    angle:degrees(Math.atan(slope)),rms};
}

export const sectors=[
  {view:3,top:397,bottom:456,seed:[229,-.5],minWidth:12,maxWidth:21,levels:[22,28,32,36,40]},
  {view:4,top:528,bottom:576,seed:[928,.335],minWidth:20,maxWidth:30,levels:[32,55,80,110,140]},
];

export function glassAngle(camera,center,height,run){
  const [x,y,z]=center;
  const p=sign=>project(camera,[x,y+sign*height*run/2,z+sign*height/2]);
  const top=p(1),bottom=p(-1);
  return {top,bottom,angle:degrees(Math.atan2(bottom[0]-top[0],bottom[1]-top[1]))};
}

export function aroundStern(c,roi,grey,glass){
  const samples=roi.levels.map(t=>scanPane(grey,1280,roi,t));
  const trace=samples[2],prediction=run=>glassAngle(c,glass.center,glass.height,run);
  const curve=Array.from({length:101},(_,i)=>prediction(i/100));
  const closest=value=>curve.reduce((best,{angle},i)=>
    Math.abs(angle-value)<Math.abs(curve[best].angle-value)?i:best,0);
  return {view:roi.view,trace,samples,curve,run:closest(trace.angle)/100};
}

export function vertices(batch) {
  const bytes=Buffer.from(batch.points,'base64');
  assert.equal(bytes.length,12*batch.vertices);
  const ins=Buffer.from(batch.indices,'base64'),stride=batch.vertices>65535?4:2;
  assert.equal(ins.length,stride*batch.triangles*3);
  const ordered=Buffer.alloc(36*batch.triangles);
  for(let i=0;i<3*batch.triangles;i++){
    const index=ins.readUIntLE(i*stride,stride);
    assert(index<batch.vertices);
    bytes.copy(ordered,12*i,12*index,12*(index+1));
  }
  assert.equal(sha(ordered),batch.sha256);
  return Array.from({length:batch.vertices},(_,i)=>
    [bytes.readFloatLE(12*i),-bytes.readFloatLE(12*i+8),bytes.readFloatLE(12*i+4)]);
}
function extent(points,i){
  const list=points.map(p=>p[i]);
  return [Math.min(...list),Math.max(...list)];
}

// Image-plane breadth of the shelf. The near cheek occludes part of the
// lip in the second photograph. Keep that apparent width separate.
export const visibleShelf=[
  [[245,624],[419,660],[178,668],[392,716]],
  [[162,553],[220,592],[93,577],[175,635]],
];
export function shelfMeasure(points){
  const [a,b,c,d]=points;
  const [w,h]=d.map((x,i)=>x-c[i]);
  const width=Math.hypot(w,h);
  const start=a.map((n,i)=>(n+b[i])/2);
  const depth=(w*(c[1]-start[1])-h*(c[0]-start[0]))/width;
  const end=[start[0]-h*depth/width,start[1]+w*depth/width];
  assert(depth>0&&width>0);
  return {points,start,end,depth,width,aspect:depth/width};
}

export function readSections(surface) {
  assert.equal(surface.coordinates,'metres, x starboard, y up, z aft');
  const points=(name,finish=null)=>{
    const obj=surface.parts.find(p=>p.name===name);
    assert(obj,name);
    const rows=obj.batches.filter(b=>!finish||b.material===finish).flatMap(vertices);
    assert(rows.length);
    return rows;
  };
  const nose=extent(points('Danube bow / Continuous shell'),1)[1];
  const glazing=points('Danube bow / Windshield');
  const surround=points('Danube bow / Common recessed visor','Danube bow / Coaming');
  const [innerX,outerX]=extent(glazing.filter(p=>p[0]>0),0);
  // Recover the front skin of the starboard glass, before any projection.
  const rim=new Map();
  for(const [x,y,z] of glazing){
    const key=x+','+y;
    if(x>0&&(!rim.has(key)||rim.get(key)[2]<z))rim.set(key,[x,y,z]);
  }
  const rimX=(innerX+outerX)/2,midY=(Math.max(...glazing.map(p=>p[1]))+Math.min(...glazing.map(p=>p[1])))/2;
  const theta=([x,y])=>Math.atan2(midY-y,x-rimX);
  const paneRim=[...rim.values()].sort((a,b)=>theta(a)-theta(b));
  assert.equal(paneRim.length,48);
  const foot=surround.filter(([x,y])=>Math.abs(x)<.00001&&y>10);
  const [inner,outer]=extent(foot,1);
  const top=y=>Math.max(...foot.filter(p=>p[1]===y).map(p=>p[2]));
  const drop=top(inner)-top(outer);
  const edge=y=>[-1,1].map(sign=>surround
    .filter(v=>v[1]===y&&v[2]===top(y))
    .sort((a,b)=>sign*(a[0]-b[0]))[0]);
  const lip=[...edge(inner),...edge(outer)];
  const [high,low]=extent(glazing,1);
  const visorTop=y=>Math.max(...glazing.filter(p=>p[1]===y).map(p=>p[2]));
  const panePlanes=Array.from({length:5},(_,i)=>{
    const glass=points('Aft viewport '+(i+1)+' • laminated glass');
    return [0,1,2].map(d=>extent(glass,d));
  });
  const middle=panePlanes[2],height=middle[2][1]-middle[2][0];
  assert(panePlanes.every(pane=>pane[1].every((v,i)=>Math.abs(v-middle[1][i])<1e-5)));
  const center=middle.map(([a,b])=>(a+b)/2);
  const pitch=(panePlanes[4][0][0]-panePlanes[0][0][0])/4;
  const gasket=extent(points('Aft viewport 3 • pressure gasket'),0);
  const glassShare=(middle[0][1]-middle[0][0])/pitch;
  const gasketShare=(gasket[1]-gasket[0])/pitch;
  return {nose,paneRim,paneCentre:rimX,frontSpan:outerX*2,lowerSetback:nose-low,upperSetback:nose-high,
    shelf:[[nose-outer,top(outer)],[nose-inner,top(inner)]],
    glazing:[[nose-low,visorTop(low)],[nose-high,visorTop(high)]],
    lip,run:outer-inner,drop,downhill:degrees(Math.atan2(drop,outer-inner)),
    panes:{span:panePlanes[4][0][1]-panePlanes[0][0][0],panePlanes,height,center,pitch,glassShare,gasketShare}};
}
