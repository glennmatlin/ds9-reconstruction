const byId=id=>document.getElementById(id);
const {models,views,decks}=JSON.parse(byId('archive').textContent);
const names=Object.keys(models), modes=['drawings','decks','concepts'];
const pick=byId('pick'), info=byId('info'), caption=byId('caption');
const plot=byId('plot'), orbit=byId('orbit');
const metric=(k,v)=>`<div class="metric"><span>${k}</span><strong>${v}</strong></div>`;
const decimal=x=>x.toFixed(2);
let showShip, redraw, mode;

function showDrawing(v) {
  const [x0,y0,x1,y1]=v.box;
  const [length,span]=v.vertical?[y1-y0,x1-x0]:[x1-x0,y1-y0];
  const unit=v.referenceMetres/length;
  const [across,along]=v.ratio.split('/').map(c=>({H:'Height',B:'Beam',L:'Length'})[c]);
  const options=v.points.map(([label],i)=>`<option value="${i}">${i+1} · ${label}</option>`).join('');
  info.innerHTML=`<div class="tag">${v.source}</div><h2>${v.title}</h2>
    ${metric('Assumed '+along.toLowerCase(),decimal(v.referenceMetres)+' m')}
    ${metric(across+' / '+along.toLowerCase(),(span/length).toFixed(6))}
    ${metric('Implied '+across.toLowerCase(),decimal(span*unit)+' m')}
    <div class="pair">
      <label>From<select id="from">${options}</select></label>
      <label>To<select id="to">${options}</select></label>
      <output id="answer"></output><span id="delta"></span>
    </div>`;
  const from=byId('from'),to=byId('to');
  const defaults={profile:[0,2],dorsal:[14,15],ventral:[11,12],bow:[3,4],stern:[4,5],patent:[1,2],construction:[1,3],table:[1,2]};
  [from.selectedIndex,to.selectedIndex]=defaults[v.key]||[0,v.points.length-1];
  caption.textContent='Pick two landmarks to measure their separation on this drawing. The frame shows its measured limits. Each grid square spans 10% of the horizontal reference.';
  let next=from;
  function paint() {
    const i=from.selectedIndex,j=to.selectedIndex;
    const width=plot.clientWidth,height=plot.clientHeight;
    if(!width || mode!=='drawings') return;
    const k=Math.min((width-76)/length,(height-105)/span);
    const l=(width-k*length)/2,t=(height-k*span)/2;
    const pts=v.points.map(([name,x,y])=>{
      const [u,w]=v.vertical?[y1-y,x-x0]:[x-x0,y-y0];
      return {name,x:l+k*u,y:t+k*w,u,w};
    });
    const a=pts[i],b=pts[j],dx=(b.u-a.u)*unit,dy=(a.w-b.w)*unit;
    byId('answer').textContent=decimal(Math.hypot(dx,dy))+' m projected';
    byId('delta').textContent=`Δ right  ${decimal(dx)} m   ·   Δ up  ${decimal(dy)} m`;
    const gold='#ffcb82',teal='#6be3d0';
    plot.innerHTML=`<svg width="100%" height="100%" role="group" aria-label="Measured landmarks">
      <defs><pattern id="grid" patternUnits="userSpaceOnUse" x="${l}" y="${t}" width="${length*k/10}" height="${length*k/10}">
        <path d="M 0 ${length*k/10} V 0 H ${length*k/10}" stroke="#345065" fill="none"/></pattern></defs>
      <rect x="${l}" y="${t}" width="${k*length}" height="${k*span}" stroke="#628398" fill="url(#grid)"/>
      <g text-anchor="middle" fill="#b4cddd" font-size="12" font-family="monospace">
        <text x="${width/2}" y="${t-30}">${along.toUpperCase()}  ${decimal(v.referenceMetres)} m</text>
        <text x="${width/2}" y="${height-t+38}">${v.points.length} PICKS  /  ${v.basis.join(' × ')} PX${v.vertical?'  /  ROTATED':''}</text>
      </g>
      <path d="M ${a.x} ${a.y} H ${b.x} V ${b.y}" stroke="#a5b7c4" stroke-dasharray="4 5" fill="none"/>
      <path d="M ${a.x} ${a.y} L ${b.x} ${b.y}" stroke="${gold}" stroke-width="2"/>
      ${pts.map((p,n)=>{
        const selected=n===i||n===j, color=selected?gold:teal;
        return `<g data-index="${n}" style="cursor:pointer" transform="translate(${p.x},${p.y})">
          <title>${p.name} · ${v.points[n].slice(1).join(', ')} px</title>
          <circle r="12" fill="transparent"/>
          <circle r="${selected?6:4}" stroke="#0a1721" stroke-width="1.5" fill="${color}"/>
          ${selected?`<text text-anchor="middle" font-size="12" font-weight="600" y="${p.y>height/2?22:-12}" fill="${color}">${n+1}</text>`:''}
        </g>`;
      }).join('')}</svg>`;
    plot.querySelectorAll('[data-index]').forEach(g=>g.onclick=()=>{
      next.selectedIndex=Number(g.dataset.index);
      next=next===from?to:from;
      paint();
    });
  }
  redraw=paint;
  from.onchange=to.onchange=paint;
  paint();
}
function showConcept(index) {
  const name=names[index];
  const descriptions=[
    'A broad faceted bow, a deep neck and high engine mounts. Try the side view to check the gap between the hulls.',
    'The swept bow blends into a lower drive hull. Look down from above to compare the outer engines with the tips of the forward hull.',
    'A forked bow, narrow spine and a high crossbar. Use the bow view to check the opening below the bar.'
  ];
  caption.textContent='Drag to orbit. Use the wheel or + and − to zoom. Switch concepts to compare them at the same angle.';
  try {
    showShip??=makeOrbit(orbit);
    const ship=showShip(models[name]);
    const triangles=ship.parts.reduce((n,p)=>n+p.indices.length/3,0);
    info.innerHTML=`<div class="tag">ORIGINAL CONCEPT 0${index+1}</div><h2>${name}</h2><p>${descriptions[index]}</p>
      ${metric('Triangles',triangles.toLocaleString('en-US'))}${metric('Materials',ship.parts.length)}
      ${metric('Beam / length',(ship.span[2]/ship.span[0]).toFixed(3))}
      ${metric('Height / length',(ship.span[1]/ship.span[0]).toFixed(3))}
      <p>This is a shape study. It has no assigned real-world scale. The viewer uses two-sided shading and simplified light.</p>`;
  } catch(e) {info.textContent=e.message;}
}
function filterDecks() {
  const text=byId('query').value.trim().toLowerCase();
  const matches=decks.filter(([d,s,h])=>/^\d+$/.test(text)?d===Number(text):(s+' '+h).toLowerCase().includes(text));
  byId('count').textContent=matches.length?`${matches.length} of 42 decks. A dash means there is no assignment here.`:'No matching deck. Try a room name or a deck from 1 to 42.';
  const table=document.querySelector('tbody');
  table.replaceChildren();
  for(const row of matches){
    const tr=table.insertRow();
    for(const value of row) tr.insertCell().textContent=value||'–';
  }
}
function openStudy() {
  const [hash,key]=location.hash.slice(1).split('/');
  mode=modes.includes(hash)?hash:'drawings';
  for(const id of modes) byId(id).setAttribute('aria-pressed',String(id===mode));
  const concept=mode==='concepts',listing=mode==='decks';
  byId('overline').textContent=concept?'ORIGINAL DESIGNS  /  THREE BLOCKOUTS':'NCC-1701-D  /  THE NEXT GENERATION';
  byId('title').textContent=concept?'Ship concepts':listing?'Enterprise-D deck index':'Enterprise-D measurements';
  byId('note').textContent=concept?'These designs are separate from the Enterprise-D. No concept has been selected.':
    listing?'Research notes only. Deck assignments can vary between sources.':'All scales are provisional. Each drawing has its own calibration.';
  pick.hidden=byId('workspace').hidden=listing;
  byId('directory').hidden=!listing;
  plot.hidden=concept;
  byId('tools').hidden=orbit.hidden=!concept;
  redraw=null;
  if(listing) {filterDecks();return;}
  const choices=concept?names.map(n=>[n,n]):views.map(v=>[v.key,v.title]);
  pick.replaceChildren(...choices.map(([value,name])=>new Option(name,value)));
  pick.selectedIndex=Math.max(0,choices.findIndex(([v])=>v===key));
  if(concept) showConcept(pick.selectedIndex);
  else showDrawing(views[pick.selectedIndex]);
}
for(const id of modes) byId(id).onclick=()=>{location.hash=id;};
pick.onchange=()=>{location.hash=mode+'/'+pick.value;};
byId('query').oninput=filterDecks;
window.onhashchange=openStudy;
new ResizeObserver(()=>redraw?.()).observe(plot);
openStudy();
