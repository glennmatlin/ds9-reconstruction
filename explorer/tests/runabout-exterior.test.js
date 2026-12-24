import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import * as T from 'three';
import {finishes} from '../src/interior-finishes.js';
import {cabinHatch,danube,hatch,pilot,pressureHull,runabout,sill} from '../src/runabout.js';
import {boardingTunnel} from '../src/boarding-tunnel.js';
import {runabout as installedRunabout} from '../src/runabout-09.js';
import {surfaces} from '../src/runabout-exterior.js';
import installedSurface from '../src/runabout-09-surface.json' with {type:'json'};
import {aftSideCenters,foreSideCenter,sternCenters} from '../src/runabout-glazing.js';
import {browCastings} from '../src/runabout-roof.js';
import {helm} from '../src/helm.js';
import {nacelleHalf} from '../src/nacelles.js';
import {group} from '../src/parts.js';
import {letters} from '../src/fronts.js';

const glass='Runabout flight glass',ivory='Runabout ivory composite';
const vector=p=>new T.Vector3(...p);
const near=(a,b,gap=.002)=>assert.ok(Math.abs(a-b)<=gap,a+' differs from '+b);
const mock=()=>new Proxy({},{
  get:(target,key)=>target[key]??=new T.MeshStandardMaterial({name:key,side:T.DoubleSide})
});
const collisionSegments=[];
const {body}=runabout(finishes(),(...record)=>collisionSegments.push(record));
body.updateMatrixWorld(true);

function hits(root,from,to){
  const origin=vector(from),delta=vector(to).sub(origin),length=delta.length();
  return new T.Raycaster(origin,delta.normalize(),0,length).intersectObject(root,true);
}

function sightline(outside,inside,count=2){
  for(const [start,end] of [[outside,inside],[inside,outside]]){
    const result=hits(body,start,end);
    assert.ok(result.every(hit=>hit.object.material.name===glass),
      'Opaque surface across '+outside+' to '+inside+': '+result.map(h=>h.object.material.name));
    const faces=new Set(result.map(hit=>Math.round(hit.distance*1e5)));
    assert.equal(faces.size,count,'Wrong glass surface count at '+outside+' to '+inside);
  }
}

test('four aft side windows and five stern panes have clear through cuts in both directions',t=>{
  let sideRays=0,sternRays=0;
  for(const side of [-1,1])for(const center of aftSideCenters){
    for(const y of [.98,1.16,1.34,1.52,1.70])for(const offset of [-.13,0,.13]){
      const z=center-.07*(y-.84)+offset;
      sightline([side*2.4,y,z],[side*1.24,y,z]);
      sideRays+=2;
    }
    const mullion=hits(body,[side*2.4,1.34,9.52],[side*1.24,1.34,9.52]);
    assert.equal(mullion[0].object.material.name,ivory);
    assert.ok(mullion.every(h=>h.object.material.name!==glass));
  }
  for(const x of sternCenters)for(const y of [.98,1.16,1.34,1.52,1.70]){
    for(const offset of [-.09,0,.09]){
      sightline([x+offset,y,11.05],[x+offset,y,9.75]);
      sternRays+=2;
    }
  }
  for(const x of [-.756,-.252,.252,.756]){
    const mullion=hits(body,[x,1.34,11.05],[x,1.34,9.75]);
    assert.equal(mullion[0].object.material.name,ivory);
    assert.ok(mullion.every(h=>h.object.material.name!==glass));
  }
  t.diagnostic(JSON.stringify({sideRays,sternRays}));
});

test('two lateral eye-level apertures preserve the pilot view and solid pale cheeks',t=>{
  let clear=0;
  for(const side of [-1,1]){
    for(const y of [1.43,1.52,1.61])for(const offset of [-.22,0,.22]){
      const z=foreSideCenter[0]+offset;
      sightline([side*3.18,y,z],[side*2.55,y,z]);
      clear+=2;
    }
    const cheek=hits(body,[side*3.25,1.5,-9.0],[side*1.56,1.5,-9.0]);
    const low=hits(body,[side*3.35,.613,-7.739],[side*2.72,.613,-7.739]);
    const service=hits(body,[side*3.35,.613,-3.442],[side*2.72,.613,-3.442]);
    for(const z of [-8.35,-7.086])for(const y of [1.489,1.521,1.553]){
      const [lip]=hits(body,[side*3.35,y,z],[side*2.72,y,z]);
      assert.equal(lip.object.material.name,'Runabout glazed surround');
    }
    assert.equal(cheek[0].object.material.name,ivory);
    assert.equal(low[0].object.material.name,ivory);
    assert.equal(service[0].object.material.name,'Tinted panels');
    assert.ok(service.some(h=>h.object.material.name===ivory));
    assert.ok([...cheek,...low,...service].every(h=>h.object.material.name!==glass));
  }
  // The laminated windscreens now have separate inner and outer surfaces.
  for(const x of [-.755,.755])sightline([x,1.62,-11.30],[x,1.62,-9.25]);
  sightline([pilot[0],pilot[1],-11.3],pilot);
  t.diagnostic(JSON.stringify({clear,forwardRays:6}));
});

// A real edge crossing on either triangle surface is required. Overlapping
// bounding boxes only select which pair needs the narrow-phase ray test.
function crossing(source,target){
  const position=source.geometry.attributes.position,index=source.geometry.index;
  const total=index?.count??position.count,ray=new T.Raycaster();
  let contacts=0;
  for(let i=0;i<total;i+=3)for(let j=0;j<3;j++){
    const point=k=>new T.Vector3().fromBufferAttribute(position,index?index.getX(k):k)
      .applyMatrix4(source.matrixWorld);
    const a=point(i+j),b=point(i+(j+1)%3),delta=b.sub(a),length=delta.length();
    if(length<1e-9)continue;
    ray.set(a,delta.normalize());ray.far=length;
    contacts+=ray.intersectObject(target).filter(hit=>hit.distance<=length).length;
  }
  return contacts;
}

function contacts(a,b){
  const A=new T.Box3().setFromObject(a,true),B=new T.Box3().setFromObject(b,true);
  return A.intersectsBox(B)?crossing(a,b)+crossing(b,a):0;
}

function seated(a,b){
  const n=contacts(a,b);
  assert.ok(n>0,a.name+' has no triangle contact with '+b.name);
  return n;
}

test('all aperture rings seat their glass and contact their individual pressure skin and hull mounts',t=>{
  const raw=pressureHull(mock(),()=>{});
  raw.updateMatrixWorld(true);const checks={};
  const roots=[
    ['Port aft glazing',['Port preserved aft spar','Port stern support']],
    ['Starboard aft glazing',['Starboard preserved aft spar','Starboard stern support']],
    ['Stern glazing',['Stern sill','Stern lintel','Port stern support','Starboard stern support']],
    ['Port fore side glazing',['Port fore cheek frame']],
    ['Starboard fore side glazing',['Starboard fore cheek frame']],
    ['Paired recessed windshield',[0,1,2,3].map(i=>'Window well return '+i)],
  ];
  let panes=0,detached=0;
  for(const [name,mounts] of roots){
    const glazing=raw.getObjectByName(name),skin=glazing.getObjectByName('Through-cut pressure skin');
    const frames=glazing.children.filter(item=>item.isGroup);
    const report=mounts.map(mount=>seated(skin,raw.getObjectByName(mount)));
    for(const frame of frames){
      const pane=frame.getObjectByName('Seated glass'),gasket=frame.getObjectByName('Window gasket');
      const lip=frame.getObjectByName('Window lip');
      report.push([seated(pane,gasket),seated(gasket,lip),seated(lip,skin)]);
      panes++;
      const negative=pane.clone();
      negative.position.y+=3;negative.updateMatrixWorld(true);
      assert.equal(contacts(negative,gasket),0);
      detached++;
    }
    checks[name]=report;
  }
  assert.equal(panes,13);assert.equal(detached,13);
  for(const side of ['Port','Starboard']){
    const part=raw.getObjectByName(side+' short service fitting');
    const collar=part.getObjectByName('Service fitting collar');
    checks[side+' short service']=[
      seated(part.getObjectByName('Set-back dark service panel'),collar),
      seated(collar,raw.getObjectByName(side+' passage pressure wall'))
    ];
  }
  const plates=raw.getObjectsByProperty('name','Pale low inspection plate');
  assert.equal(plates.length,2);
  for(const plate of plates){
    const side=new T.Box3().setFromObject(plate).getCenter(new T.Vector3()).x<0?'Port':'Starboard';
    checks[side+' inspection plate']=seated(plate,raw.getObjectByName(side+' lower cockpit skin'));
  }
  t.diagnostic(JSON.stringify({checks,panes,detached}));
});

test('the two swept ivory fairings contact their own wing and casing and retain the measured taper',t=>{
  const right=nacelleHalf(mock()),left=right.clone();left.scale.x=-1;
  for(const source of [right,left]){
    source.updateMatrixWorld(true);
    const fairing=source.getObjectByName('Swept wing to nacelle fairing');
    const casing=source.getObjectByName('Warp nacelle outer casing');
    const arch=source.getObjectByName('Down-curving nacelle support');
    const mounts=[seated(fairing,casing),seated(fairing,arch)];
    const course=source.getObjectByName('Fairing ribbed trim course');
    const ribs=source.children.filter(o=>o.name==='Cross rib on fairing');
    assert.equal(ribs.length,32);
    const trim=seated(course,fairing);
    const fasteners=ribs.map(rib=>seated(rib,fairing));
    const negative=fairing.clone();
    negative.position.y+=3;negative.updateMatrixWorld(true);
    assert.equal(contacts(negative,casing),0);
    assert.equal(contacts(negative,arch),0);
    t.diagnostic(JSON.stringify({mounts,trim,minimumRibContact:Math.min(...fasteners)}));
  }
  const stations=[
    [5.04,5.09,5.94,.955],[6.80,5.22,5.94,.89],[7.67,5.32,5.94,.71],
    [8.74,5.47,5.94,.30],[9.20,5.58,5.92,-.03],[9.47,5.67,5.87,-.21]
  ];
  for(const side of [-1,1])for(const [z,inner,outer,height] of stations){
    const x=side*T.MathUtils.lerp(inner,outer,.25);
    const [hit]=hits(body,[x,4.5,z],[x,-1.3,z]);
    assert.ok(hit);
    near(hit.point.y,height,.018);
    assert.equal(hit.object.material.name,ivory);
  }
});

function glyphCentroids(title,width,height){
  const text=group(title);
  letters(text,title,new T.MeshBasicMaterial(),width,0,height,0);
  const source=text.children[0].geometry,pos=source.attributes.position;
  source.computeBoundingBox();
  const size=source.boundingBox.getSize(new T.Vector3()),front=source.boundingBox.max.z,result=[];
  for(let i=0;i<pos.count;i+=3){
    if([0,1,2].some(j=>Math.abs(pos.getZ(i+j)-front)>1e-7))continue;
    // The production batch removes zero-area font faces.
    const xy=[0,1,2].map(j=>new T.Vector3(pos.getX(i+j)*width/size.x,pos.getY(i+j)*height/size.y,0));
    if(xy[1].clone().sub(xy[0]).cross(xy[2].clone().sub(xy[0])).lengthSq()<1e-15)continue;
    const center=new T.Vector3().fromBufferAttribute(pos,i)
      .add(new T.Vector3().fromBufferAttribute(pos,i+1))
      .add(new T.Vector3().fromBufferAttribute(pos,i+2)).divideScalar(3);
    result.push([center.x*width/size.x,center.y*height/size.y]);
  }
  return result;
}

function triangleCenters(mesh){
  const pos=mesh.geometry.attributes.position,index=mesh.geometry.index,result=[];
  for(let i=0;i<index.count;i+=3){
    const center=new T.Vector3();
    for(let j=0;j<3;j++)center.add(new T.Vector3().fromBufferAttribute(pos,index.getX(i+j)));
    result.push(center.divideScalar(3).applyMatrix4(mesh.matrixWorld));
  }
  return result;
}

test('registries follow the skin, retain the selected hull inscription and read correctly on both sides',t=>{
  const hull=body.getObjectByName('Runabout pressure hull'),wing=body.getObjectByName('Danube-class warp nacelles');
  const groups=[hull,wing],registry='Runabout charcoal registration',actual={};
  for(const root of groups){
    const label=root.children.find(o=>o.material.name===registry);
    for(const p of triangleCenters(label)){
      const side=Math.sign(p.x),nose=root===hull&&Math.abs(p.x)<1.1;
      const name=nose?'nose':root===wing?'fairing '+side:'hull '+side;
      const [origin,end]=nose?[[p.x,3,p.z],[p.x,0,p.z]]:
        [[(root===wing?6.85:3.5)*side,p.y,p.z],[p.x-side*.02,p.y,p.z]];
      const skin=root.children.find(o=>o.material.name===(nose?'Runabout champagne alloy':ivory));
      const [carrier]=hits(skin,origin,end);
      assert.ok(carrier,'Missing skin beneath '+name+' at '+p.toArray());
      const gap=nose?p.y-carrier.point.y:(p.x-carrier.point.x)*side;
      assert.ok(gap>.0008&&gap<.006,'Paint no longer follows its face at '+name+' '+gap);
      const xy=nose?[-p.x,p.z+10.95]:root===wing?[side*(6.37-p.z),p.y-.388]:
        [side*(-8.52-p.z),p.y-.288];
      (actual[name]??=[]).push(xy);
    }
  }
  for(const [name,width,height,title] of [
    ['nose',2.05,.20,'NCC-72452'],['fairing -1',2.28,.173,'NCC-72452'],
    ['fairing 1',2.28,.173,'NCC-72452'],['hull -1',2.05,.10,'U.S.S. RIO GRANDE'],
    ['hull 1',2.05,.10,'U.S.S. RIO GRANDE']
  ]){
    const expected=glyphCentroids(title,width,height);
    assert.equal(actual[name].length,expected.length);
    for(const [i,point] of actual[name].entries()){
      near(point[0],expected[i][0],1e-5);near(point[1],expected[i][1],1e-5);
    }
  }
  t.diagnostic(JSON.stringify(Object.fromEntries(Object.entries(actual).map(([name,faces])=>[name,faces.length]))));
});

test('the procedural exterior keeps its envelope and the installed cabin collision segments',t=>{
  const box=new T.Box3().setFromObject(body,true),size=box.getSize(new T.Vector3());
  near(size.x,danube.beam);near(size.y,danube.height);
  near(size.z,danube.length);near(box.min.y,-sill);
  assert.equal(collisionSegments.length,138);
  assert.equal(createHash('sha256').update(JSON.stringify(collisionSegments)).digest('hex'),
    '7bab7ee20fc30717f89ecf28821a1b233974ad917b6c2bacd2f9881591fb30ec');
  let triangles=0,meshes=0;
  body.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
  const raw=pressureHull(mock(),()=>{});
  let detail=0;
  for(const name of ['Runabout forebody','Port exterior castings','Starboard exterior castings']){
    raw.getObjectByName(name).traverse(part=>{
      if(part.isMesh)detail+=(part.geometry.index?.count??part.geometry.attributes.position.count)/3;
    });
  }
  // Keep the earlier hull allowance separate from the new cockpit and hardware.
  assert.ok(triangles-detail<40000);
  assert.ok(triangles<48000&&meshes<70);
  t.diagnostic(JSON.stringify({bounds:[box.min.toArray(),box.max.toArray()],meshes,triangles,detail}));
});

test('the rolled shoulders, through-cut windshield and casting all join the actual keel',t=>{
  const raw=pressureHull(mock(),()=>{});
  raw.updateMatrixWorld(true);
  const part=name=>raw.getObjectByName(name);
  const all=name=>raw.getObjectsByProperty('name',name);
  const keel=part('Rising fore keel'),base=part('Nose foundation');
  const front=part('Outer windshield surround'),seat=part('Inclined brow seat');
  const plate=part('Inclined registry casting'),insert=part('Registry insert');
  const checks=[seated(keel,base),seated(plate,base),seated(insert,plate),
    seated(front,plate),seated(front,seat)];
  assert.equal(all('Bow registration index').length,2);
  for(const tab of all('Bow registration index'))checks.push(seated(tab,insert));
  for(let i=0;i<4;i++)checks.push(seated(front,part('Window well return '+i)));
  for(const side of ['Port','Starboard']){
    const shoulder=part(side+' rolled shoulder'),lower=part(side+' lower cockpit skin');
    const cheek=part(side+' fore cheek frame');
    const panel=part(side+' fore side glazing').getObjectByName('Through-cut pressure skin');
    const pillar=part(side+' front pillar');
    checks.push(seated(pillar,lower),seated(pillar,panel),seated(pillar,shoulder));
    checks.push(seated(shoulder,front),seated(shoulder,seat),seated(shoulder,lower),
      seated(lower,keel),seated(cheek,shoulder),seated(cheek,lower),
      seated(panel,lower),seated(panel,shoulder));
    const emblem=part(side+' insignia roundel');
    checks.push(seated(emblem,lower),seated(part(side+' delta'),emblem));
    const stripes=all(side+' hull pennant');
    assert.equal(stripes.length,4);
    for(const stripe of stripes)checks.push(seated(stripe,lower));
    const seams=all(side+' transverse shoulder joint');
    assert.equal(seams.length,5);
    for(const s of seams)checks.push(seated(s,shoulder));
    const panels=all(side+' cheek inset'),joints=all(side+' cheek seam');
    assert.equal(panels.length,2);assert.equal(joints.length,16);
    for(const s of [...panels,...joints]){
      const n=contacts(s,lower)+contacts(s,cheek)+contacts(s,panel);
      assert.ok(n,s.name+' is detached');
      checks.push(n);
    }
  }
  const castings=browCastings(mock());
  castings.updateMatrixWorld(true);
  const tabs=all('Brow index');
  assert.equal(tabs.length,2);
  for(const tab of tabs)checks.push(seated(tab,seat));
  assert.equal(castings.children.length,2);
  for(const row of castings.children){
    const carrier=row.getObjectByName('Brow carrier'),bed=row.getObjectByName('Pocket bed');
    checks.push(seated(carrier,seat),seated(bed,carrier));
    const slats=row.children.filter(o=>o.name==='Recessed louver');
    assert.equal(slats.length,12);
    for(const detail of row.children){
      if(detail===carrier||detail===bed)continue;
      const mount=['Copper inlet','Recessed louver'].includes(detail.name)?bed:carrier;
      checks.push(seated(detail,mount));
    }
    const detached=carrier.clone();
    detached.position.y+=5;
    detached.updateMatrixWorld(true);
    assert.equal(contacts(detached,seat),0);
  }
  t.diagnostic(JSON.stringify({directMounts:checks.length,minimumPairs:Math.min(...checks)}));
});

test('the swept casting clears the carpet and every occupied cockpit station',t=>{
  const m=mock(),raw=pressureHull(m,()=>{}),cabin=helm(m,()=>{});
  raw.updateMatrixWorld(true);cabin.updateMatrixWorld(true);
  const pieces=raw.getObjectByName('Runabout forebody').getObjectsByProperty('isMesh',true);
  pieces.push(raw.getObjectByName('Inclined brow seat'));
  const furnishings=cabin.getObjectsByProperty('isMesh',true);
  const floor=raw.children.find(o=>o.material===m.carpet);
  const bounds=p=>new T.Box3().setFromObject(p,true);
  near(bounds(floor).min.z,-10.72);
  const occupied=[floor,...furnishings].map(item=>[item,bounds(item)]);
  let pairs=0;
  for(const piece of pieces){
    const box=bounds(piece);
    for(const [item,zone] of occupied){
      if(box.intersectsBox(zone)){
        assert.equal(contacts(piece,item),0,piece.name+' cuts into '+item.material.name);
        pairs++;
      }
    }
  }
  assert.ok(pieces.length>=87&&furnishings.length>=596&&pairs>0);
  // A lower rear flange extending into the weave must fail the same check.
  const heel=raw.getObjectByName('Nose foundation').clone();
  heel.position.y-=.014;heel.updateMatrixWorld(true);
  assert.ok(contacts(heel,floor)>0);
  t.diagnostic(JSON.stringify({parts:pieces.length,occupied:occupied.length,pairs}));
});

test('both cockpit side skins close continuously onto the keel below the deck',()=>{
  const raw=pressureHull(mock(),()=>{});
  raw.updateMatrixWorld(true);
  const forebody=raw.getObjectByName('Runabout forebody');
  for(const side of [-1,1]){
    for(let z=-11.33;z< -7.04;z+=.064){
      for(const y of [-.102,-.068,-.042,-.009,.019]){
        const ray=hits(forebody,[side*3.5,y,z],[side*2.10,y,z]);
        // At the jamb the pillar is outermost. Require both skin surfaces behind it.
        const skin=ray.filter(hit=>hit.object.name.endsWith('lower cockpit skin'));
        assert.ok(skin.length>=2,'Open side at '+[side,y,z]);
        near(Math.abs(skin[0].point.x-skin.at(-1).point.x),.020);
      }
    }
  }
});

test('the wedge follows independent shoulder and glass sections without a projecting roof',()=>{
  const hull=body.getObjectByName('Runabout pressure hull');
  for(const s of [-1,1]){
    // Probed on the saved film model away from the stations used to loft the browser.
    for(const [z,y] of [[-11.2,.29],[-10.5,.87],[-10,1.33],[-9.4,1.87],[-8.7,2.31],
      [-8,2.47],[-7.6,2.52],[-7.1,2.60]]){
      const [hit]=hits(hull,[s*1.85,4,z],[s*1.85,-.4,z]);
      near(hit.point.y,y,.065);
    }
    for(const [y,z] of [[1.24,-10.066],[1.4,-9.881],[1.62,-9.64],[1.93,-9.26]]){
      const x=s*.87;
      const [front]=hits(hull,[x,y,-12],[x,y,-8.55]);
      assert.equal(front.object.material.name,glass);
      near(front.point.z,z,.073);
    }
  }
});

test('the cabin eye has the same transmission in local and moving flight coordinates',()=>{
  const hull=body.getObjectByName('Runabout pressure hull');
  const pane=hull.children.find(o=>o.material.name===glass).clone();
  const camera=new T.PerspectiveCamera();
  for(const moved of [false,true]){
    if(moved){
      pane.position.set(802,130,-375);
      pane.rotation.set(.27,1.34,.17);
    }
    pane.updateMatrixWorld(true);
    for(const [position,expected] of [[pilot,.16],[[0,1.6,9.4],.16],[[-4,4,-14],.80]]){
      camera.position.copy(pane.localToWorld(vector(position)));
      pane.material.onBeforeRender(null,null,camera,pane.geometry,pane);
      near(pane.material.opacity,expected,1e-6);
    }
  }
});

// Require every fitting to intersect its own seat. A neighboring rib or
// side wall cannot qualify as the carrier for a detached panel.
test('all casing, shoulder, instrument and shelf fittings reach the pressure hull',t=>{
  const raw=pressureHull(mock(),()=>{});
  raw.updateMatrixWorld(true);
  const roof='Main roof skin',housing='Instrument housing';
  const byName=name=>raw.getObjectsByProperty('name',name);
  const checks=[];
  function attach(part,parents){
    const matches=parents.map(q=>contacts(part,q)).filter(count=>count>0);
    assert.equal(matches.length,1,part.name+' at '+part.position.toArray()+' against '+parents[0]?.name);
    checks.push(matches[0]);
    const detached=part.clone();
    detached.position.y+=8;detached.updateMatrixWorld(true);
    assert.ok(parents.every(q=>contacts(detached,q)===0));
  }
  for(const [name,base,count] of [
    [housing,roof,1],['Stern casting',housing,1],['Fore grille bed',housing,1],
    ['Roof bank bed',housing,2],['Roof bank base','Roof bank bed',4],
    ['Roof bank block','Roof bank base',16],['Roof bank lid','Roof bank block',16]
  ]){
    const parts=byName(name);
    assert.equal(parts.length,count);
    for(const o of parts)attach(o,byName(base));
  }
  let details=0;
  for(const side of ['Port','Starboard']){
    const wall=side+' passage pressure wall',flank=side+' hatch wall';
    const castings=raw.getObjectByName(side+' exterior castings');
    const local=name=>castings.getObjectsByProperty('name',name);
    for(const name of [wall,flank])attach(raw.getObjectByName(name),byName(roof));
    const links=[
      ['Panel return',wall,side==='Port'?2:3],['Joint above short port',wall,4],
      ['Upper service plate',wall,1],['Collar bed',wall,1],['Shadow well','Collar bed',1],
      ['Silver collar rib','Shadow well',12],['Collar rail','Collar bed',2],
      ['Cast collar seat',wall,3],['Raised casing','Cast collar seat',3],
      ['Band across casing','Raised casing',9],['Lower service shelf',wall,1],
      ['Shelf grille seat','Lower service shelf',1],['Shelf vane','Shelf grille seat',8],
      ['Module seam',wall,4],['Module skin','Module seam',4],['Module shoulder line','Module skin',4],
      ['Cheek joint',flank,side==='Port'?10:19],['Shoulder division',roof,20],
      ['Instrument division',housing,4],['Long instrument division',housing,1],
      ['Grille strip','Fore grille bed',7],['Aft indicator casing','Stern casting',1],
      ['Indicator slot','Aft indicator casing',2],['Roof bank rail','Roof bank bed',2],
      ['Bank latch','Roof bank lid',16]
    ];
    const accounted=new Set();
    for(const [name,base,count] of links){
      const parts=local(name);
      assert.equal(parts.length,count,side+' '+name);
      const anchors=local(base).length?local(base):byName(base);
      for(const part of parts){
        attach(part,anchors);accounted.add(part);
        if(name==='Shelf vane'){
          const s=side==='Port'?-1:1,{y,z}=part.position;
          const [face]=hits(raw,[s*3.6,y,z],[s*2.6,y,z]);
          assert.ok(face.object===part,side+' vane hidden by '+face.object.name);
        }
      }
    }
    assert.equal(accounted.size,castings.getObjectsByProperty('isMesh',true).length);
    details+=accounted.size;
  }
  t.diagnostic(JSON.stringify({details,links:checks.length,minimumPairs:Math.min(...checks)}));
});

test('the guided shutter clears the hull and the fully extended boarding tunnel throughout travel',t=>{
  const m=mock(),raw=pressureHull(m,()=>{}),panel=cabinHatch(m);
  const ship=installedRunabout(finishes(),()=>{}),leaf=ship.body.getObjectByName('Port cabin hatch');
  const dock=group('Boarding tunnel in ship coordinates');
  dock.rotation.y=-Math.PI/2;
  boardingTunnel(dock,finishes(),()=>{},hatch)(0);
  raw.updateMatrixWorld(true);dock.updateMatrixWorld(true);
  const guide=raw.getObjectByName('Hatch guide');
  seated(guide,raw.getObjectByName('Hatch lintel'));
  seated(guide,raw.getObjectByName('Port hatch wall'));
  const box=o=>new T.Box3().setFromObject(o,true);
  const core=panel.getObjectByName('Door core');
  panel.scale.copy(leaf.scale);panel.updateMatrixWorld(true);
  const outside=panel.children.find(o=>o.name==='Door face'&&o.position.x<0);
  const lines=panel.children.filter(o=>o.name.endsWith('joint'));
  assert.equal(lines.length,4);
  for(const line of lines)seated(line,outside);
  for(const s of [-1,1]){
    const parts=panel.children.filter(o=>Math.sign(o.position.x)===s);
    const face=parts.find(o=>o.name==='Door face'),base=parts.find(o=>o.name==='Door backing');
    seated(face,base);seated(base,core);
    for(const detail of parts.filter(o=>o!==face&&o!==base))seated(detail,face);
  }
  const closed=hatch,opened=hatch+1.671,range=new T.Box3();
  for(const f of [0,1]){
    ship.close(f);ship.body.updateMatrixWorld(true);
    near(leaf.position.z,f?closed:opened);range.union(box(leaf));
  }
  const gap=range.min.x-box(dock).max.x;
  assert.ok(gap>.006,'Sliding leaf crosses the extended gangway');
  const installed=surfaces(installedSurface);
  installed.updateMatrixWorld(true);
  const installedGuide=installed.getObjectByName('Danube hull / Hatch guide').children[0];
  // Retain every actual triangle that reaches any part of the swept box.
  // This keeps the narrow-phase contact test affordable across all 33 poses.
  const closeParts=[];
  for(const o of installed.getObjectsByProperty('isMesh',true)){
    if(o===installedGuide||!box(o).intersectsBox(range))continue;
    const {index,attributes:{position}}=o.geometry,tri=new T.Triangle(),points=[];
    for(let i=0;i<index.count;i+=3){
      const corners=[tri.a,tri.b,tri.c];
      for(let j=0;j<corners.length;j++)
        corners[j].fromBufferAttribute(position,index.getX(i+j)).applyMatrix4(o.matrixWorld);
      if(range.intersectsTriangle(tri))points.push(...corners.flatMap(v=>v.toArray()));
    }
    if(!points.length)continue;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    const part=new T.Mesh(geometry,o.material);
    part.name=o.parent.name+'/'+o.name;
    part.updateMatrixWorld(true);
    closeParts.push(part);
  }
  let poses=0;
  for(let k=0;k<=32;k++){
    ship.close(k/32);ship.body.updateMatrixWorld(true);
    near(leaf.position.z,T.MathUtils.lerp(opened,closed,k/32));
    const current=box(leaf);
    assert.ok(range.containsBox(current));
    for(const [j,want] of [[current.max.y,2.262],[current.min.y,.012]])near(j,want);
    assert.ok(leaf.children.some(mesh=>contacts(mesh,installedGuide)>0),'Slider separates from its own guide at pose '+k);
    for(const obstacle of closeParts)for(const mesh of leaf.children){
      assert.equal(contacts(mesh,obstacle),0,'Shutter strike at pose '+k+' on '+obstacle.name);
    }
    if(k===0||k===32){
      for(const z of [-6.67,-6.16,-5.65])for(const y of [.18,1.10,1.97]){
        const ray=hits(ship.body,[-3.65,y,z],[-2.45,y,z]);
        if(k===0)assert.equal(ray.length,0);
        else assert.ok(ray.length&&ray.every(hit=>hit.object.parent===leaf));
      }
    }
    poses++;
  }
  // The moving exterior must remain at the fitted sidewall rather than drift
  // back out to the wider, procedural preview shell.
  near(leaf.position.x,-2.59);
  t.diagnostic(JSON.stringify({poses,gap,travel:opened-closed,guide:'upper edge on lintel'}));
});
