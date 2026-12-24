// Between two bands on the filming model, the long plates resolve into
// smaller, offset stamped covers. Positions follow the under and hub photos.
// The aperture cutouts and service lamps remain part of the actual stock.
const width=2048, height=384;
const span=150, rise=26.4;
const edges=[-13.2,-8.94,-4.16,1.02,5.42,9.48,13.2];
const regular=[4,22.7,38.6,58.2,76.2,94.6,112.3,130.75,146];
const alternate=[4,24.95,42.45,60.7,78.2,96.6,114.9,132.45,146];
const breakpoints=[regular,regular,alternate,regular,alternate,regular];
const tones=[
  [209,216,207,229,204,224,211,215],
  [214,196,218,209,224,207,214,201],
  [209,223,206,224,212,199,218,213],
  [218,204,222,212,200,222,206,218],
  [212,219,210,211,220,202,214,213],
  [220,206,222,209,227,206,219,210],
];
// Each pair gives the start and count of stamped subpanels in a course.
// The two middle courses keep uninterrupted land at the optical mounts.
const covers=[
  [],
  [[5,2],[14,2],[28,2],[45.45,3],[60,1],[76.6,3],[103.6,2],[114,4],[131.4,3]],
  [[5.2,2],[25.4,1],[44,1],[54.85,1],[62.1,3],[79.2,2],[87.9,1],[98.2,4],[117,2],[133.4,2]],
  [[23.2,1],[43.7,3],[58.8,3],[80.7,2],[95.4,1],[104.2,1],[112.95,4],[140.6,1]],
  [],
  [],
];
const clamp=x=>Math.min(1,Math.max(0,x));

// The tooling on the glass and metal crosses the same cut boundaries.
export function habitatStamps(){
  return covers.flatMap((run,row)=>run.flatMap(([start,count])=>
    Array.from({length:count},(_,i)=>({
      row,x:start+(i+.5)*4.08,y:(edges[row]+edges[row+1])/2,
      halfHeight:(edges[row+1]-edges[row])/2,
      sequence:(i+row+Math.floor(start))%3,
    }))));
}

export function plateMap(){
  const tone=new Uint8Array(width*height);
  const heightField=new Uint8Array(width*height);
  for(const [row,course] of covers.entries()){
    let last=0;
    for(const [x,n] of course){
      const end=x+n*4.08;
      const right=breakpoints[row].findIndex(edge=>edge>x);
      if(right<1||x<breakpoints[row][right-1]+.3||end>breakpoints[row][right]-.3||x<last+.3){
        throw Error('Stamped panel crosses a major joint in course '+row);
      }
      last=end;
    }
  }
  for(let j=0;j<height;j++){
    const y=(j+.5)*rise/height-rise/2;
    let row=0;
    while(y>edges[row+1])row++;
    const bottom=edges[row], top=edges[row+1];
    const dv=Math.min(y-bottom,top-y);
    const boundaries=breakpoints[row];
    const rowPlates=tones[row];
    let col=0;
    for(let i=0;i<width;i++){
      const x=(i+.5)*span/width, offset=j*width+i;
      while(col<7&&x>boundaries[col+1])col++;
      const du=Math.min(x-boundaries[col],boundaries[col+1]-x);
      const d=Math.max(0,Math.min(du,dv));
      const seam=1-clamp((d-.044)/.13);
      const roll=clamp(d/.34);
      const albedo=rowPlates[col];
      let value=albedo*(1-.72*seam);
      let relief=54+(68+(albedo-210)*.72)*roll;
      for(const [start,count] of covers[row]){
        const local=x-start;
        if(local<0||local>=count*4.08)continue;
        const flank=local%4.08;
        const border=Math.min(flank,4.08-flank,dv-.085);
        if(border<=0)continue;
        const land=clamp((border-.08)/.15);
        const joint=1-clamp((border-.032)/.105);
        const sequence=(Math.floor(local/4.08)+row+Math.floor(start))%3;
        value=(value+(sequence-1)*9)*(.99-.66*joint);
        relief=relief+land*67-joint*32;
        // Three rows of round impressions show in both neutral hero views.
        // Keep these shallow. Neither view establishes a through hole.
        const dx=flank-2.04,dy=y-(top+bottom)*.5;
        const r2=dx*dx+dy*dy;
        if(r2<.96){
          const r=Math.sqrt(r2);
          const surround=clamp((.86-r)/.26);
          const lip=clamp((.15-Math.abs(r-.59))/.1);
          const cup=clamp((.54-r)/.18);
          const center=sequence===1?0:clamp((.275-r)/.11);
          value*=1-.14*surround+.20*lip-.61*cup+.57*center;
          relief+=18*surround+31*lip-75*cup+63*center;
        }
        break;
      }
      tone[offset]=Math.round(value);
      heightField[offset]=Math.round(Math.min(255,Math.max(0,relief)));
    }
  }
  return {width,height,tone,heightField};
}
