import {box,group,slab} from './parts.js';

// Relative to the deck, in metres. The flat access doors in photos 1 and 2
// give way to a small shelf and ribbed collar just forward of the wing.
// A mounting pad extends inside the actual skin. The raised pieces share
// the depth of their base rather than sitting in front of it.
function fitting(g,m,name,x,y,z,w,h,d,angle=0){
  const o=box(g,m,x,y,z,w,h,d);
  o.name=name;o.rotation.y=angle;
  return o;
}

function trunk(g,m,s){
  const taper=.737/8.306;
  const skin=z=>3.076+.0695*Math.hypot(1,taper)-taper*(z+4.092);
  const angle=-s*Math.atan(taper);
  function plate(mat,name,z,y,length,height,inside=-.014,outside=.012){
    return fitting(g,mat,name,s*(skin(z)+(inside+outside)/2),y,z,
      outside-inside,height,length,angle);
  }
  // The port shutter extends aft to -3.700 at full travel.
  for(const z of [-3.855,-3.027,-2.659]){
    if(s===-1&&z< -3.68)continue;
    plate(m.metal,'Panel return',z,1.516,.022,1.594);
  }
  for(const [y,length,z] of [[2.274,.994,-3.146],[1.79,.36,-2.835],[.873,.992,-3.153],[1.203,.607,-3.344]]){
    plate(m.metal,'Joint above short port',z,y,length,.019);
  }
  plate(m.alloy,'Upper service plate',-2.838,2.034,.296,.379);
  plate(m.cool,'Collar bed',-2.355,1.451,.518,1.968,-.044,.063);
  plate(m.charcoal,'Shadow well',-2.369,1.535,.422,1.312,.052,.078);
  for(let i=0;i<12;i++){
    plate(i===0||i===11?m.alloy:m.enamel,'Silver collar rib',-2.362,.972+.099*i,.365,.051,.069,.127);
  }
  for(const z of [-2.591,-2.127])plate(m.metal,'Collar rail',z,1.451,.04,1.868,.044,.134);
  // The pressure collar wraps the module and ends in three stepped shoes.
  for(const [z,width,face] of [[-1.851,.454,.243],[-1.464,.242,.175],[-1.100,.427,.099]]){
    plate(m.cool,'Cast collar seat',z,1.218,width,2.36,-.037,face);
    plate(m.enamel,'Raised casing',z,1.248,width-.046,2.204,face-.015,face+.042);
    for(const y of [.422,1.759,2.007]){
      plate(m.alloy,'Band across casing',z,y,width-.035,.036,face+.03,face+.058);
    }
  }
  // The oblong mark is deliberately left exposed. The small slotted
  // shelf is below it and has a blunted end in the high forward photo.
  const corners=[[2.985,-3.635],[3.243,-3.635],[3.357,-3.51],[3.275,-2.604],[3.213,-2.523],[2.912,-2.523]];
  slab(g,m.enamel,corners.map(([x,z])=>[x*s,z]),.155,.207,.014).name='Lower service shelf';
  // The chamfer reaches 276 mm beyond the parent wall. Expose the grille
  // on that face so the seat crosses the shelf instead of hiding inside it.
  plate(m.charcoal,'Shelf grille seat',-3.050,.152,.728,.128,.242,.288);
  for(let i=0;i<8;i++){
    plate(i===0||i===7?m.alloy:m.bronze,'Shelf vane',-3.346+.084*i,.153,.034,.109,.281,.307);
  }
  for(const [i,z] of [-.413,.618,1.861,3.247].entries()){
    const w=[.860,1.120,1.283,1.404][i];
    plate(m.metal,'Module seam',z,1.368,w,1.799,-.016,.017);
    plate(i===0?m.alloy:m.enamel,'Module skin',z,1.359,w-.035,1.749,.008,.039);
    plate(m.cool,'Module shoulder line',z,1.799,w-.03,.024,.029,.047);
  }
}

function flank(g,m,s){
  function line(z0,z1,y0,y1,mat=m.metal){
    fitting(g,mat,'Cheek joint',s*3.117,(y0+y1)/2,(z0+z1)/2,.015,y1-y0,z1-z0);
  }
  for(const z of [-4.23,-4.93,-5.24,...(s>0?[-5.774,-6.188,-6.894]:[])]){
    line(z-.009,z+.009,.052,.178);
    line(z-.009,z+.009,.448,z===-4.93?.906:2.311);
  }
  for(const y of [.91,1.77])line(-5.24,-4.23,y-.011,y+.011);
  line(-4.92,-4.249,.938,1.736,m.alloy);
  line(-5.225,-4.95,1.09,1.736,m.cool);
  if(s>0){
    line(-6.89,-5.24,1.685,1.706);
    line(-6.89,-6.188,1.068,1.094);
    line(-6.177,-5.793,1.720,2.253,m.alloy);
  }
}

function roof(g,m,s){
  // Keep longitudinal joints on the same straight sections as the roof loft.
  const stations=[[-6.354,2.742],[-5.39,2.962],[-3.56,2.991],[1.28,3.139],
    [4.22,3.077],[9.31,2.61],[10.67,2.468]];
  function height(z){
    const k=Math.max(1,stations.findIndex(row=>row[0]>=z));
    const [a,h]=stations[k-1],[b,j]=stations[k];
    return h+(j-h)*(z-a)/(b-a);
  }
  function stroke(x,z0,z1,width,mat=m.metal,name='Shoulder division'){
    const a=height(z0),b=height(z1);
    fitting(g,mat,name,s*x,(a+b)/2,(z0+z1)/2,width,.021,Math.hypot(z1-z0,b-a))
      .rotation.x=-Math.atan2(b-a,z1-z0);
  }
  for(const z of [-6.222,-5.49,-4.77,-3.60,-2.34,-1.79,-.866]){
    stroke(2.135,z-.01,z+.01,1.137);
  }
  for(const [a,b] of [[-6.226,-5.39],[-5.39,-3.56],[-3.56,-.866]]){
    stroke(2.08,a,b,.021);stroke(2.699,a,b,.016);
  }
  const slope=(3.075-2.820)/(-5.39+6.354);
  fitting(g,m.metal,'Instrument division',s*.968,2.820+slope*(-5.791+6.354),-5.791,.499,.018,.026)
    .rotation.x=-Math.atan(slope);
  for(const [z,len] of [[-5.031,.64],[-3.00,.83],[-4.15,.83]]){
    fitting(g,m.metal,'Instrument division',s*.968,3.075,z,len,.018,.026);
  }
  fitting(g,m.metal,'Long instrument division',s*1.02,3.075,-3.575,.02,.018,1.15);
  for(let j=0;j<7;j++)fitting(g,m.alloy,'Grille strip',s*.266,3.097,-4.308-j*.076,.407,.032,.024);
  // The bronze caps are visible on both shoulders of the aft casting.
  fitting(g,m.collar,'Aft indicator casing',s*.985,3.696,7.325,.232,.333,.513);
  for(const z of [7.21,7.416])fitting(g,m.charcoal,'Indicator slot',s*1.1,3.761,z,.031,.077,.092);
  for(const z of [8.88,9.16,9.405,9.994,10.369])stroke(1.312,z-.011,z+.011,.434);
  stroke(1.345,8.883,9.31,.021);stroke(1.345,9.31,10.365,.021);
  for(const z of [1.46,5.17]){
    fitting(g,m.alloy,'Roof bank rail',s*1.243,3.51,z,.138,.171,1.511);
    for(let j=0;j<4;j++){
      const along=z+(j-1.5)*.362;
      for(const q of [-1,1])fitting(g,m.cool,'Bank latch',s*(.48+q*.146),3.658,along,.054,.027,.188);
    }
  }
}

export function surfaceFittings(parent,m){
  for(const s of [-1,1]){
    const parts=group((s===-1?'Port':'Starboard')+' exterior castings');
    parent.add(parts);trunk(parts,m,s);flank(parts,m,s);roof(parts,m,s);
  }
}

export function hatchFittings(shutter,m){
  // All marks on the sliding leaf move with the door.
  for(const z of [-.422,.267]){
    fitting(shutter,m.cool,'Door vertical joint',-.168,1.346,z,.014,1.391,.017);
  }
  for(const y of [1.013,1.782]){
    fitting(shutter,m.cool,'Door horizontal joint',-.168,y,-.076,.014,.019,.706);
  }
}
