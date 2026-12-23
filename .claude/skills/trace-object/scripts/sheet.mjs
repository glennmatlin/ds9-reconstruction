// Node 18+. All input pairs are [x,y] in their own image frame.
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

function requireThat(ok, message) {
  if (!ok) throw new Error(message);
}
const text = s => typeof s === 'string' && s.trim().length > 0;
const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
const sha = b => createHash('sha256').update(b).digest('hex');
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt = n => Number(n.toPrecision(4)).toString();

function fit(controls) {
  if (!controls.length) return [1,0,0,0];
  requireThat(controls.length >= 2, 'Use at least two different anchors');
  const mean = key => [0,1].map(i => controls.reduce((s,p)=>s+p[key][i],0)/controls.length);
  const [x,y] = mean('model'), [u,v] = mean('photo');
  let dot=0, cross=0, norm=0;
  for (const p of controls) {
    const X=p.model[0]-x, Y=p.model[1]-y, U=p.photo[0]-u, V=p.photo[1]-v;
    dot += X*U + Y*V;
    cross += X*V - Y*U;
    norm += X*X + Y*Y;
  }
  const a=dot/norm, b=cross/norm;
  requireThat(norm>0 && Math.hypot(a,b)>0, 'Degenerate anchors');
  return [a,b,u-a*x+b*y,v-b*x-a*y];
}

export function measure(input) {
  const {title,source,size,view,scale,anchors=[],checks=[],lines=[],dimensions=[]}=input;
  requireThat(text(title) && text(source), 'Identify this view and its source');
  requireThat(point(size) && size.every(n=>Number.isInteger(n)&&n>0), 'Invalid image size');
  requireThat(['perspective','orthographic','rectified'].includes(view), 'Specify the projection');
  const inside = p => point(p) && p.every((n,i)=>n>=0 && n<=size[i]);
  const pair = ps => Array.isArray(ps)&&ps.length===2&&ps.every(inside)&&distance(...ps)>0;
  if (scale !== undefined) {
    requireThat(view!=='perspective', 'For perspective use projected pixels or rectify a known plane first');
    requireThat(scale && pair(scale.points) && Number.isFinite(scale.length) && scale.length>0 &&
      text(scale.unit) && text(scale.basis), 'Invalid calibration or missing basis');
  }
  const k = scale ? scale.length/distance(...scale.points) : 1;
  const seen = new Set();
  for (const p of [...anchors,...checks]) {
    requireThat(text(p.name)&&point(p.model)&&inside(p.photo),'Invalid landmark');
    for (const key of [p.name,'m:'+p.model,'p:'+p.photo]) {
      requireThat(!seen.has(key),'Repeated landmark or fit/check overlap: '+p.name);
      seen.add(key);
    }
  }
  const matrix=fit(anchors), [a,b,tx,ty]=matrix;
  const project = ([x,y])=>[a*x-b*y+tx,b*x+a*y+ty];
  const residuals = rows => {
    const points=rows.map(p=>{
      const predicted=project(p.model);
      const delta=predicted.map((n,i)=>n-p.photo[i]);
      return {name:p.name,predicted,delta,error:Math.hypot(...delta)};
    });
    return {points,rms:points.length ? Math.sqrt(points.reduce((s,p)=>s+p.error**2,0)/points.length) : null};
  };
  const extent = ps => {
    requireThat(Array.isArray(ps)&&ps.length===2&&ps.every(point),'Expected a point pair');
    return distance(...ps.map(project));
  };
  const rows=dimensions.map(d=>{
    requireThat(text(d.name)&&pair(d.photo),'Invalid dimension');
    const px=distance(...d.photo);
    const row={name:d.name,px,value:px*k};
    for (const key of ['model','proposal']) {
      if (d[key]===undefined) continue;
      row[key]=extent(d[key])*k;
      row[key+'MinusObserved']=row[key]-row.value;
    }
    return row;
  });
  const paths=lines.map(l=>{
    requireThat(['observed','model','proposal','inferred'].includes(l.layer) &&
      Array.isArray(l.points) && l.points.length>=2 && l.points.every(l.layer==='model'||l.layer==='proposal'?point:inside),
      'Invalid layer or line coordinates');
    return {...l,points:['model','proposal'].includes(l.layer)?l.points.map(project):l.points};
  });
  requireThat(paths.length || rows.length, 'Supply traces or dimensions');
  const result={matrix,anchors:residuals(anchors),checks:residuals(checks),unit:scale?.unit??'px',
    unitsPerPixel:k,dimensions:rows,paths};
  JSON.stringify(result,(_,v)=>{
    requireThat(typeof v!=='number'||Number.isFinite(v),'Non-finite result');
    return v;
  });
  return result;
}

const styles = {
  observed:['#00ddbc',''],model:['#50b9ff','8 4'],proposal:['#ff9e36','15 3 3 3'],
  inferred:['#dfafff','2 5'],dimensions:['#fff09e','']
};

function artwork(input,r) {
  const [w,h]=input.size, width=Math.max(w,h)/520;
  const groups=Object.fromEntries(Object.keys(styles).map(key=>[key,[]]));
  for (const l of r.paths) {
    groups[l.layer].push('<polyline points="'+l.points.join(' ')+'"><title>'+escape(l.name??l.layer)+'</title></polyline>');
  }
  input.dimensions?.forEach(({photo:[p,q],name},i)=>{
    const x=(p[0]+q[0])/2, y=(p[1]+q[1])/2;
    groups.dimensions.push(`<path d="M${p} L${q}"><title>${escape(name)}</title></path>
      <circle cx="${x}" cy="${y}" r="${width*5}" fill="#14202a"/>
      <text x="${x}" y="${y+width*2}" text-anchor="middle" font-family="sans-serif" font-size="${width*6}" fill="white" stroke="none">${i+1}</text>`);
  });
  const layers=Object.entries(groups).map(([key,items])=>{
    const [color,dash]=styles[key];
    return `<g id="${key}" stroke="${color}" stroke-dasharray="${dash||'none'}" fill="none">${items.join('\n')}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" stroke-width="${width}" stroke-linejoin="round">
<title>${escape(input.title)}</title><rect id="paper" width="100%" height="100%" fill="#14202a"/>
${layers.join('\n')}</svg>`;
}

export function sheet(input, image) {
  const r=measure(input);
  const svg=artwork(input,r);
  let photo='';
  if (image) {
    requireThat(image.length>=24 && image.subarray(0,8).toString('hex')==='89504e470d0a1a0a' &&
      image.readUInt32BE(16)===input.size[0] && image.readUInt32BE(20)===input.size[1],
      'Use a matching oriented PNG with the recorded pixel dimensions');
    r.imageSha256=sha(image);
    photo='<img alt="Reference" src="data:image/png;base64,'+image.toString('base64')+'">';
  }
  const unit=escape(r.unit);
  const table=r.dimensions.map((d,i)=>{
    function column(key) {
      const diff=d[key+'MinusObserved'];
      return diff===undefined?'&ndash;':fmt(d[key])+' ('+(diff>0?'+':'')+fmt(diff)+')';
    }
    return `<tr><td>${i+1}. ${escape(d.name)}</td><td>${fmt(d.value)}</td><td>${column('model')}</td><td>${column('proposal')}</td></tr>`;
  }).join('');
  const residuals=(id,label)=>{
    const {points,rms}=r[id];
    if (!points.length) return id==='checks'?'No independent check supplied.':'Using shared pixel coordinates.';
    return label+' RMS '+fmt(rms)+' px. '+points.map(p=>escape(p.name)+' '+fmt(p.error)+' px').join(' · ');
  };
  const layers=Object.keys(styles).filter(key=>r.paths.some(l=>l.layer===key)||(key==='dimensions'&&table));
  if (photo) layers.unshift('photo');
  const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>${escape(input.title)}</title>
<style>
body{background:#101820;color:#ecf4f9;font:16px/1.5 system-ui;margin:auto;max-width:1250px;padding:2vw}
h1{font-size:1.6rem}figure{position:relative;margin:1em 0;background:#14202a}
img{position:absolute;width:100%;height:100%;inset:0}svg{position:relative;display:block;width:100%;height:auto}
#paper{display:none}input{accent-color:#79e4dc}label{margin-right:1em}section{overflow:auto}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
td,th{padding:.55em;border-bottom:1px solid #3b4b58;text-align:right}td:first-child,th:first-child{text-align:left}
${layers.map(key=>'#toggle-'+key+':not(:checked)~figure '+(key==='photo'?'img':'#'+key)+'{display:none}').join('\n')}
</style><h1>${escape(input.title)}</h1><p>${escape(input.source)} · ${input.view} · ${input.size.join(' × ')} px</p>
${layers.map(key=>`<input type="checkbox" checked id="toggle-${key}"><label style="color:${styles[key]?.[0]??'white'}" for="toggle-${key}">${key}</label>`).join('')}
<figure>${photo}${svg}</figure>
<p>${input.scale ? escape(input.scale.basis) : 'Projected lengths in pixels.'}</p>
${table?`<section><table><thead><tr><th>Distance (${unit})</th><th>Observed</th><th>Model (Δ)</th><th>Proposal (Δ)</th></tr></thead><tbody>${table}</tbody></table></section><p>Δ is the displayed alternative minus the observation.</p>`:''}
<p>${residuals('anchors','Fit')}<br>${residuals('checks','Check')}</p>
${input.note?'<p>'+escape(input.note)+'</p>':''}</html>`;
  return {svg,html,report:{input,...r}};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  requireThat(process.argv.length===4,'Usage: node sheet.mjs picks.json fresh-folder');
  const [file,dest]=process.argv.slice(2);
  const input=JSON.parse(readFileSync(file,'utf8'));
  const image=input.image?readFileSync(resolve(dirname(file),input.image)):null;
  const {svg,html,report}=sheet(input,image);
  mkdirSync(dest,{mode:0o700});
  for (const [name,data] of [['Drawing.svg',svg],['Review.html',html],['Measurements.json',JSON.stringify(report,null,2)]]) {
    writeFileSync(join(dest,name),data+'\n',{flag:'wx',mode:0o600});
  }
}
