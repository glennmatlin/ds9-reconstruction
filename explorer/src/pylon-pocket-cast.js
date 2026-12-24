import * as T from 'three';
import profile from './pylon-pocket-profile.json' with {type:'json'};

const across=Math.sqrt(1-.32**2),rise=2.31;
const center=(well,y)=>T.MathUtils.lerp(well.inner,well.outer,(y-well.low)/(well.high-well.low));

// Open-bay lower rails: cross-section, then preview and detailed rows
// ordered from the ring. Each row gives height and the two seat depths.
const rails=[
  [-7.1,-5.5,0.95,1.32,
    [[34.5,2.21,2.14],[58,2.21,2.19],[79.75,2.18,2.19],[139.75,1.21,0.19],[153,1.21,0.19]],
    [[34.5,0.18,0.19],[38,0.24,0.24],[41.25,0.24,0.24],[43.5,0.28,0.28],[53.25,0.28,0.28],[66,0.18,0.18],[77.75,0.22,0.19],[90.5,0.23,0.21],[103.75,0.23,0.21],[118.75,0.22,0.22],[137,0.22,0.22],[139.75,1.21,0.19],[153,1.21,0.19]]],
  [-13.5,-11.7,-7.3,1.03,
    [[38,0.94,0.98],[50.75,0.95,0.98],[63.75,0.95,0.96],[76,0.9,0.93],[136,0.77,0.18]],
    [[38,0.24,0.24],[41.25,0.24,0.24],[43.5,0.24,0.24],[46,0.19,0.19],[48.5,0.29,0.29],[53.25,0.29,0.29],[55.5,0.19,0.19],[66,0.18,0.18],[77.75,0.21,0.22],[90.5,0.22,0.23],[103.5,0.23,0.23],[118.75,0.23,0.22],[136,0.18,0.22]]],
];

// The two shallow ridges follow the expanding web toward the ring in
// miniature views 2 and 5. Keep both strips on the inboard face when
// the crease bends away from the near-vertical row of pockets.
function sweptWeb(rows,sign,vertex,quad){
  const levels=rows.map(row=>row[0][1]);
  for(const [start,end,left,crown,right,lift] of [
    [34.5,153,.65,.71,.83,1.32],[38,136,.45,.51,.63,1.03],
  ]){
    let previous;
    for(const y of [start,start+5,...levels.filter(v=>v>start+5&&v<end-5),end-5,end]){
      const j=levels.findIndex(v=>v>=y),t=(y-levels[j-1])/(levels[j]-levels[j-1]);
      const edge=i=>{
        const [x,,z]=rows[j-1][i], [a,,b]=rows[j][i];
        return across*T.MathUtils.lerp(x,a,t)+sign*.32*T.MathUtils.lerp(z,b,t);
      };
      const a=edge(0),b=edge(1);
      const height=lift*T.MathUtils.smoothstep(Math.min(y-start,end-y),0,5);
      const row=[left,crown,right].map((f,i)=>vertex([T.MathUtils.lerp(a,b,f),y],i===1?height:-.43));
      if(previous)for(let i=0;i<2;i++)quad(previous[i],previous[i+1],row[i+1],row[i],2);
      previous=row;
    }
  }
}

function limit(y,column){
  const rows=profile.bounds;
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    if(y<=b[0])return T.MathUtils.lerp(a[column],b[column],(y-a[0])/(b[0]-a[0]));
  }
  return rows.at(-1)[column];
}

function surface(sign,support){
  const normal=new T.Vector3(-.32,0,sign*across);
  const ray=new T.Raycaster();
  const start=new T.Vector3(),direction=normal.clone().negate();
  const fitted=new Map();
  const sample=(u,y)=>{
    const key=u+','+y;
    if(!fitted.has(key)){
      start.set(across*u,y,sign*.32*u).addScaledVector(normal,280);
      ray.set(start,direction);
      fitted.set(key,ray.intersectObjects(support,false)[0]?.point);
    }
    return fitted.get(key);
  };
  return ([u,y],height,heelU)=>{
    const seat=sample(heelU??u,y);
    if(!seat)throw Error('Unsupported pocket casting at '+[u,y]);
    if(heelU!==undefined){
      // The flared heel projects a hard step across the well. Continue its
      // straight bevel inboard so the floor spans the shoulder underneath.
      const offset=u-heelU;
      return seat.clone().add(new T.Vector3(across*offset,0,sign*.32*offset))
        .addScaledVector(normal,height-.32/across*offset);
    }
    const near=[sample(u-1.7,y),sample(u+1.7,y),sample(u,y-2.1),sample(u,y+2.1)]
      .filter(Boolean);
    const slope=near.reduce((sum,point)=>sum+point.clone().sub(seat).dot(normal),0)/(near.length||1);
    const fair=height>0?T.MathUtils.clamp(slope,0,.63):0;
    return seat.clone().addScaledVector(normal,height+fair);
  };
}

function inside(p,a,b,c){
  const cross=(x,y)=>(y[0]-x[0])*(p[1]-x[1])-(y[1]-x[1])*(p[0]-x[0]);
  const sides=[cross(a,b),cross(b,c),cross(c,a)];
  return sides.every(v=>v>1e-6)||sides.every(v=>v< -1e-6);
}

function floorSites(floor,well,refine){
  const faces=T.ShapeUtils.triangulateShape(floor.map(p=>new T.Vector2(...p)),[]);
  if(refine){
    // The long third pocket crosses the joint between the foot and pressure skin.
    for(const f of [.29,.41,.51,.63,.76])for(const side of [-1,1]){
      const y=T.MathUtils.lerp(well.low,well.high,f);
      const point=[center(well,y)+side*.284*well.width,y];
      const index=faces.findIndex(face=>inside(point,...face.map(i=>floor[i])));
      if(index<0)continue;
      const [a,b,c]=faces[index],last=floor.length;
      floor.push(point);
      faces.splice(index,1,[a,b,last],[b,c,last],[c,a,last]);
    }
  }
  return faces;
}

function fittedCover(panel,floor,triangles,bottom,positions,n){
  const plane=floor.map(([u,y])=>new T.Vector3(u,y,0));
  const weight=new T.Vector3();
  return panel.map(([u,y])=>{
    const target=new T.Vector3(u,y,0);
    for(const [a,b,c] of triangles){
      T.Triangle.getBarycoord(target,plane[a],plane[b],plane[c],weight);
      if(Math.min(weight.x,weight.y,weight.z)<-1e-6)continue;
      const point=new T.Vector3();
      for(const [k,f] of [[a,weight.x],[b,weight.y],[c,weight.z]]){
        point.addScaledVector(new T.Vector3().fromArray(positions,bottom[k]*3),f);
      }
      return [point.clone().addScaledVector(n,-.06),point.addScaledVector(n,.33)];
    }
    throw Error('Inset cover reaches beyond its pocket floor');
  });
}

function bentFloor(floor,levelsToAdd) {
  const boundary=floor.slice();
  const runs=boundary.map((_,i)=>[i]);
  const levels=new Set(boundary.map(([,y])=>y));
  // Follow the tight transition from the root foot to the pressure blade.
  const min=Math.min(...levels),max=Math.max(...levels);
  for(const y of levelsToAdd){
    if(y>min&&y<max)levels.add(y);
  }
  const add=p=>floor.push(p)-1;
  const rows=[...levels].sort((a,b)=>a-b).map(y=>{
    const ends=[];
    for(const [i,[u,a]] of boundary.entries()){
      const j=(i+1)%boundary.length,[v,b]=boundary[j];
      if(a===y)ends.push(i);
      if(y<=Math.min(a,b)||y>=Math.max(a,b))continue;
      const vertex=add([T.MathUtils.lerp(u,v,(y-a)/(b-a)),y]);
      ends.push(vertex);
      runs[i].push(vertex);
    }
    ends.sort((a,b)=>floor[a][0]-floor[b][0]);
    const a=ends[0],b=ends.at(-1);
    return [a,b];
  });
  const triangles=[];
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j];
    for(let i=1;i<a.length;i++)triangles.push([a[i-1],a[i],b[i]],[a[i-1],b[i],b[i-1]]);
  }
  for(const [i,run] of runs.entries()){
    const j=(i+1)%boundary.length;
    const order=Math.sign(boundary[j][1]-boundary[i][1]);
    run.sort((a,b)=>order*(floor[a][1]-floor[b][1]));
    run.push(j);
  }
  return {triangles,runs,rows};
}

function bentCover(panel,floor,rows,base,normal,store,triangle,quad){
  const levels=panel.map(([,y])=>y);
  const stations=rows.map(([i])=>floor[i][1]);
  const low=Math.min(...levels),high=Math.max(...levels);
  const heights=[...new Set([...levels,...stations.filter(y=>y>low&&y<high)])].sort((a,b)=>a-b);
  let last;
  for(const y of heights){
    const points=[];
    for(const [i,[u,a]] of panel.entries()){
      const [v,b]=panel[(i+1)%panel.length];
      if(a===y)points.push(u);
      if(y>Math.min(a,b)&&y<Math.max(a,b))points.push(T.MathUtils.lerp(u,v,(y-a)/(b-a)));
    }
    const next=stations.findIndex(h=>h>=y);
    const [a]=rows[next-1],[b]=rows[next];
    const fraction=(y-stations[next-1])/(stations[next]-stations[next-1]);
    const seat=base[a].clone().lerp(base[b],fraction);
    const origin=T.MathUtils.lerp(floor[a][0],floor[b][0],fraction);
    // The bent floor is straight across each heel section, so the lid
    // shares every section and keeps a constant depth above the floor.
    const row=points.sort((a,b)=>a-b).map(u=>{
      const p=seat.clone();
      p.x+=(u-origin)/across;
      return [store(p.clone().addScaledVector(normal,.33)),store(p.addScaledVector(normal,-.06))];
    });
    if(last){
      const [a,b=a]=last,[c,d=c]=row;
      if(a!==b)triangle(a[0],b[0],d[0]);
      if(c!==d)triangle(a[0],d[0],c[0]);
      quad(a[1],a[0],c[0],c[1],1);
      quad(b[1],d[1],d[0],b[0],1);
    }
    last=row;
  }
}

// The old pressure web supports these exterior faces. The rim and the
// bottom of each recess are real connected faces in the three-dimensional skin.
export function pocketCasting(parent,sign,materials,support,detail,webRows=null){
  const shape=profile[detail];
  const point=surface(sign,support),normal=new T.Vector3(-.32,0,sign*across);
  const positions=[],faces=[[],[],[]];
  const store=position=>{
    const index=positions.length/3;
    positions.push(...position.toArray());
    return index;
  };
  const capFoot=profile.wells.at(-1).high,capEnd=profile.bounds.at(-1)[0];
  // Same tipward roll as the Blender casting; the four mouth outlines stay fixed.
  const capHeight=(u,y)=>y+.31*(u-578)*Math.max(0,(y-capFoot)/(capEnd-capFoot))**2;
  const vertex=([u,y],height)=>store(point([u,capHeight(u,y)],height));
  const triangle=(a,b,c,color=0)=>faces[color].push(a,...(sign>0?[b,c]:[c,b]));
  const quad=(a,b,c,d,color)=>{triangle(a,b,c,color);triangle(a,c,d,color);};
  const edges=(n,draw)=>{for(let i=0;i<n;i++)draw(i,(i+1)%n);};
  const join=(outer,inner,color)=>edges(outer.length,(i,j)=>quad(outer[i],outer[j],inner[j],inner[i],color));
  const fill=(loop,color)=>{for(let i=1;i<loop.length-1;i++)triangle(loop[0],loop[i],loop[i+1],color);};
  const [low]=profile.bounds[0],[high]=profile.bounds.at(-1);
  const outline=shape.coordinates.map(co=>{
    const span=Math.min(co[1]-low,high-co[1]);
    return vertex(co,.16+(rise-.16)*T.MathUtils.smoothstep(span,0,6.75));
  });
  for(const [a,b,c] of shape.faces)triangle(outline[a],outline[b],outline[c]);
  const outside=shape.outside.map(co=>vertex(co,-.22));
  join(outside,shape.rim.map(i=>outline[i]),0);

  for(const [j,loop] of shape.pockets.entries()){
    const well=profile.wells[j],length=well.high-well.low;
    const floor=loop.map(i=>{
      const [u,y]=shape.coordinates[i];
      const low=well.low+1.25+(y-well.low)*(1-2.5/length);
      return [center(well,low)+(u-center(well,y))*(1-2.5/well.width),low];
    });
    const panel=[[.19,-.25],[.22,.25],[.73,.24],[.83,-.14]].map(([h,u])=>{
      const y=well.low+h*length;
      return [center(well,y)+u*well.width,y];
    });
    if(well.depthProfile){
      const [base,start,peak,fall,end]=well.depthProfile;
      const {triangles,runs,rows}=bentFloor(floor,[78,start,peak,91,104,fall,end]);
      const seat=floor.map(co=>{
        const widen=T.MathUtils.smoothstep(co[1],start,peak);
        const taper=1-T.MathUtils.smoothstep(co[1],fall,end);
        const depth=T.MathUtils.lerp(base,well.depth,widen*taper);
        // Leave 25 mm between the sampled bevel and the heel ridge in the preview.
        return point(co,rise-depth+.025,center(well,co[1])+well.width*.31);
      });
      const bottom=seat.map(store);
      for(const [a,b,c] of triangles)triangle(bottom[a],bottom[b],bottom[c],1);
      for(const [i,run] of runs.entries()){
        const a=outline[loop[i]],b=outline[loop[(i+1)%loop.length]];
        triangle(a,b,bottom[run.at(-1)],0);
        for(let k=run.length-1;k>0;k--)triangle(a,bottom[run[k]],bottom[run[k-1]],0);
      }
      bentCover(panel,floor,rows,seat,normal,store,triangle,quad);
      continue;
    }
    const depth=rise-well.depth;
    const floors=floorSites(floor,well,j===2);
    const bottom=floor.map(co=>vertex(co,depth));
    join(loop.map(i=>outline[i]),bottom.slice(0,loop.length),0);
    for(const [a,b,c] of floors)triangle(bottom[a],bottom[b],bottom[c],1);

    const raised=fittedCover(panel,floor,floors,bottom,positions,normal);
    const top=raised.map(([,surface])=>store(surface));
    fill(top,0);
    join(raised.map(([seat])=>store(seat)),top,1);
  }

  if(webRows)sweptWeb(webRows,sign,vertex,quad);
  else for(const [low,crest,high,height,preview,detailRows] of rails){
    const stations=detail==='detail'?detailRows:preview;
    const start=stations[0][0],end=stations.at(-1)[0];
    let previous;
    for(const [y,inner,toe] of stations){
      const u=limit(y,1);
      const lift=height*T.MathUtils.smoothstep(Math.min(y-start,end-y),0,5);
      const row=[vertex([u+low,y],-inner),vertex([u+crest,y],lift),vertex([u+high,y],-toe)];
      if(previous)for(let side=0;side<2;side++)quad(previous[side],previous[side+1],row[side+1],row[side],2);
      previous=row;
    }
  }

  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  let start=0;
  faces.forEach((indices,material)=>{
    geo.addGroup(start,indices.length,material);
    start+=indices.length;
  });
  geo.setIndex(faces.flat());
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,[materials.hull,materials.dark,webRows?materials.hull:materials.light]);
  mesh.name='Rounded pylon pocket casting';
  parent.add(mesh);
}
