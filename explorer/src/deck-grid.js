const scale = 10;
const half = 7350;
const width = 2*half + 1;
const last = width-1;
const epsilon = 1e-9;

function index([x,z]) {
  const i = Math.round(x*scale)+half, j = Math.round(z*scale)+half;
  return Number.isFinite(i+j) && i>=0 && i<=last && j>=0 && j<=last ? j*width+i : -1;
}

function position(i) {
  return [(i%width-half)/scale,(Math.floor(i/width)-half)/scale];
}

function rasterize(rows, wall, visitor) {
  const {x1,z1,x2,z2,r=0}=wall;
  if (![x1,z1,x2,z2,r].every(Number.isFinite) || r<0) throw new RangeError('Invalid deck wall');
  const radius=r+visitor, rr=radius*radius;
  if (!rr) return;
  const dx=x2-x1, dz=z2-z1, length2=dx*dx+dz*dz;
  const cross=radius*Math.sqrt(length2)/Math.abs(dz);

  for(let j=Math.max(-half,Math.ceil((Math.min(z1,z2)-radius)*scale-epsilon));
      j<=Math.min(half,Math.floor((Math.max(z1,z2)+radius)*scale+epsilon));j++){
    const z=j/scale, h=z-z1, tail=z-z2;
    let low=Infinity, high=-Infinity;
    const include=(a,b)=>{
      if(a>b)return;
      low=Math.min(low,a);high=Math.max(high,b);
    };
    if(h*h<rr){
      const cap=Math.sqrt(rr-h*h);include(x1-cap,x1+cap);
    }
    if(tail*tail<rr){
      const cap=Math.sqrt(rr-tail*tail);include(x2-cap,x2+cap);
    }

    // A capsule is both end disks and the strip between the two perpendiculars
    // through the ends. Its intersection with any row is a single interval.
    if(dz===0){
      if(h*h<rr)include(Math.min(x1,x2),Math.max(x1,x2));
    }else if(dx===0){
      if(h/dz>=0&&h/dz<=1)include(x1-radius,x1+radius);
    }else{
      const center=x1+dx*(h/dz), a=x1-dz*h/dx, b=a+length2/dx;
      include(Math.max(center-cross,Math.min(a,b)),Math.min(center+cross,Math.max(a,b)));
    }

    let l=Math.max(-half,Math.ceil(low*scale-epsilon)), u=Math.min(half,Math.floor(high*scale+epsilon));
    if(l>u)continue;
    // The navigation collider uses a strict distance comparison. Check
    // discretized endpoints directly, including points tangent to the capsule.
    const inside=i=>{
      const x=i/scale-x1;
      const t=length2?Math.max(0,Math.min(1,(x*dx+h*dz)/length2)):0;
      const a=x-t*dx, b=h-t*dz;
      return a*a+b*b<rr;
    };
    while(l<=u&&!inside(l))l++;
    while(l<=u&&!inside(u))u--;
    if(l>u)continue;
    (rows[j+half]??=[]).push([l+half,u+half]);
  }
}

// A row starts as unsorted wall intervals. On first access turn it into
// maximal free spans, with a flood tag stored beside each pair of endpoints.
function freeRow(rows,j) {
  const walls=rows[j];
  if(walls instanceof Int32Array)return walls;
  const spans=[];
  let left=0;
  for(const [a,b] of walls?.sort((a,b)=>a[0]-b[0])??[]){
    if(a>left)spans.push(left,a-1,0);
    left=Math.max(left,b+1);
  }
  if(left<=last)spans.push(left,last,0);
  return rows[j]=Int32Array.from(spans);
}

function firstEndingAtOrAfter(row,x) {
  let lo=0, hi=row.length/3;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(row[mid*3+1]<x)lo=mid+1;
    else hi=mid;
  }
  return lo*3;
}

export function deckGrid(walls,start=[104,0],radius=.24) {
  if(!Number.isFinite(radius)||radius<0)throw new RangeError('Invalid visitor radius');
  const rows=new Array(width);
  for(const wall of walls)rasterize(rows,wall,radius);

  const first=index(start), queue=[];
  let count=0, leak=first<0;
  function visit(j,row,k) {
    if(row[k+2])return;
    const lo=row[k], hi=row[k+1];
    // A span connected to the outside invalidates the enclosure. Stop at
    // the first boundary without retaining the unbounded outside region.
    if(j===0||j===last||lo===0||hi===last){
      leak=true;return;
    }
    row[k+2]=2;
    queue.push(j,k);
    count+=hi-lo+1;
  }
  if(first>=0){
    const j=Math.floor(first/width), x=first%width, row=freeRow(rows,j);
    const k=firstEndingAtOrAfter(row,x);
    if(k<row.length&&row[k]<=x)visit(j,row,k);
  }
  for(let i=0;i<queue.length&&!leak;i+=2){
    const j=queue[i], k=queue[i+1], row=rows[j];
    const lo=row[k], hi=row[k+1];
    for(const other of [j-1,j+1]){
      const next=freeRow(rows,other);
      for(let h=firstEndingAtOrAfter(next,lo);h<next.length&&next[h]<=hi&&!leak;h+=3){
        visit(other,next,h);
      }
      if(leak)break;
    }
  }

  const cells=new Proxy(Object.create(null),{
    get(_,key){
      if(key==='length')return width*width;
      if(typeof key!=='string'||key==='')return undefined;
      const i=Number(key);
      if(!Number.isInteger(i)||i<0||i>=width*width)return undefined;
      const x=i%width, row=freeRow(rows,Math.floor(i/width));
      const k=firstEndingAtOrAfter(row,x);
      return k===row.length||row[k]>x?1:row[k+2];
    },
  });

  // The pending list stays virtual. Map rendering can consume the alternate
  // span iterator directly, in zero-aligned decimetres [row, firstX, lastX].
  function* spans(){
    for(let i=0;i<queue.length;i+=2){
      const j=queue[i], k=queue[i+1], row=rows[j];
      yield [j-half,row[k]-half,row[k+1]-half];
    }
  }
  const pending={
    length:count,
    *[Symbol.iterator](){
      for(let i=0;i<queue.length;i+=2){
        const j=queue[i], k=queue[i+1], row=rows[j], base=j*width;
        for(let x=row[k];x<=row[k+1];x++)yield base+x;
      }
    },
  };
  return {pending,position,index,cells,leak,spans};
}
