import {BufferAttribute,BufferGeometry,DataUtils} from 'three';

function compile(profile){
  const breaks=[],slopes=[0];
  let previous=0;
  for(let i=0;i<profile.length;i++){
    const [u,height]=profile[i],next=profile[i+1];
    if(!Number.isFinite(u)||!Number.isFinite(height)||next&&next[0]<=u){
      throw Error('Grade profile requires finite, increasing coordinates');
    }
    const slope=next?(next[1]-height)/(next[0]-u):0;
    const tolerance=8*Number.EPSILON*Math.max(Math.abs(slope),Math.abs(previous));
    if(Math.abs(slope-previous)>tolerance){
      breaks.push([u,height]);
      slopes.push(slope);
      previous=slope;
    }
  }
  return {breaks,slopes,first:profile[0]?.[1]??0};
}

function bandAt(breaks,u){
  let a=0,b=breaks.length;
  while(a<b){
    const mid=(a+b)>>>1;
    if(breaks[mid][0]<=u)a=mid+1;
    else b=mid;
  }
  return a;
}

function stream(key,source,count){
  const {array,itemSize:size}=source,interleaved=source.isInterleavedBufferAttribute;
  const stride=interleaved?source.data.stride:size,offset=interleaved?source.offset:0;
  const half=source.isFloat16BufferAttribute;
  const decoded=source.normalized&&(key==='position'||key==='normal');
  const raw=(id,c)=>array[id*stride+offset+c];
  const read=half?(id,c)=>DataUtils.fromHalfFloat(raw(id,c)):
    decoded?(id,c)=>source.getComponent(id,c):raw;
  const ArrayType=half||decoded?Float32Array:array.constructor;
  const normalized=source.normalized&&!half&&!decoded;
  return {key,source,size,read,ArrayType,normalized,data:new ArrayType(count*size)};
}

// Split in the original local coordinates. Shared geometric edges take the
// same interpolation path, and both sides of a break keep their own normals.
export function gradeMesh(mesh,profile,axis=[1,0,0]){
  const source=mesh.geometry,{position}=source.attributes;
  const [dx,dz,offset]=axis,{breaks,slopes,first}=compile(profile);
  const count=position.count,streams=Object.entries(source.attributes).map(([key,attribute])=>stream(key,attribute,count));
  const pos=streams.find(s=>s.key==='position'),norm=streams.find(s=>s.key==='normal');
  const coordinates=new Float64Array(count),bands=new Uint32Array(count);
  const raised=new Float64Array(count);
  for(let i=0;i<count;i++){
    const u=dx*pos.read(i,0)+dz*pos.read(i,2)+offset,band=bandAt(breaks,u);
    coordinates[i]=u;
    bands[i]=band;
    const base=breaks[band-1];
    raised[i]=base?base[1]+slopes[band]*(u-base[0]):first;
  }

  const input=source.index?.array,length=source.index?.count??count;
  const starts=new Uint32Array(Math.floor(length/3)+1);
  const original=new Uint32Array(count),left=new Map(),cuts=new Map();
  let output=new Uint32Array(length),vertexCount=0,indexCount=0,capacity=count;
  function write(a,b,t,raise,slope){
    if(vertexCount===capacity){
      capacity=Math.max(16,Math.ceil(capacity*1.5));
      for(const s of streams){
        const next=new s.ArrayType(capacity*s.size);
        next.set(s.data);
        s.data=next;
      }
    }
    const id=vertexCount++;
    for(const s of streams){
      const start=id*s.size;
      if(a===b){
        for(let c=0;c<s.size;c++)s.data[start+c]=s.read(a,c);
      }else{
        for(let c=0;c<s.size;c++){
          const origin=s.read(a,c);
          s.data[start+c]=origin+t*(s.read(b,c)-origin);
        }
      }
      if(s===pos)s.data[start+1]+=raise;
      else if(s===norm){
        const ny=s.data[start+1],x=s.data[start]-slope*dx*ny,z=s.data[start+2]-slope*dz*ny;
        const length=Math.hypot(x,ny,z)||1;
        s.data[start]=x/length;
        s.data[start+1]=ny/length;
        s.data[start+2]=z/length;
      }
    }
    return id;
  }
  function vertex(a,band){
    if(bands[a]===band){
      if(!original[a])original[a]=write(a,a,0,raised[a],slopes[band])+1;
      return original[a]-1;
    }
    if(!left.has(a))left.set(a,write(a,a,0,raised[a],slopes[band]));
    return left.get(a);
  }
  function crossing(a,b,cut,band){
    if(coordinates[a]>coordinates[b])[a,b]=[b,a];
    const key=a+':'+b+':'+cut,side=band-cut;
    let pair=cuts.get(key);
    if(!pair)cuts.set(key,pair=[-1,-1]);
    if(pair[side]<0){
      const [u,height]=breaks[cut],t=(u-coordinates[a])/(coordinates[b]-coordinates[a]);
      pair[side]=write(a,b,t,height,slopes[band]);
    }
    return pair[side];
  }
  function face(a,b,c){
    const p=pos.data,i=a*3,j=b*3,k=c*3;
    const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];
    const u=p[k]-p[i],v=p[k+1]-p[i+1],w=p[k+2]-p[i+2];
    if(y*w===z*v&&z*u===x*w&&x*v===y*u)return;
    if(indexCount+3>output.length){
      const next=new Uint32Array(Math.max(24,Math.ceil(output.length*1.5)));
      next.set(output);
      output=next;
    }
    output[indexCount++]=a;
    output[indexCount++]=b;
    output[indexCount++]=c;
  }

  const triangle=new Uint32Array(3),polygon=new Uint32Array(5);
  for(let i=0;i+2<length;i+=3){
    starts[i/3]=indexCount;
    for(let j=0;j<3;j++)triangle[j]=input?input[i+j]:i+j;
    const [a,b,c]=triangle,max=Math.max(coordinates[a],coordinates[b],coordinates[c]);
    let band=Math.min(bands[a],bands[b],bands[c]);
    if(band===breaks.length||breaks[band][0]>=max){
      face(vertex(a,band),vertex(b,band),vertex(c,band));
      continue;
    }
    for(;;band++){
      const lo=breaks[band-1]?.[0]??-Infinity,hi=breaks[band]?.[0]??Infinity;
      let n=0;
      for(let j=0;j<3;j++){
        const from=triangle[j],to=triangle[(j+1)%3];
        const u=coordinates[from],v=coordinates[to];
        if(u>=lo&&u<=hi)polygon[n++]=vertex(from,band);
        if(u<v){
          if(u<lo&&lo<v)polygon[n++]=crossing(from,to,band-1,band);
          if(u<hi&&hi<v)polygon[n++]=crossing(from,to,band,band);
        }else{
          if(v<hi&&hi<u)polygon[n++]=crossing(from,to,band,band);
          if(v<lo&&lo<u)polygon[n++]=crossing(from,to,band-1,band);
        }
      }
      for(let j=1;j+1<n;j++)face(polygon[0],polygon[j],polygon[j+1]);
      if(hi>=max)break;
    }
  }
  starts[starts.length-1]=indexCount;

  const geometry=new BufferGeometry();
  geometry.name=source.name;
  geometry.userData={...source.userData};
  const ids=output.subarray(0,indexCount);
  geometry.setIndex(new BufferAttribute(vertexCount<65535?new Uint16Array(ids):ids,1));
  for(const {key,source,size,normalized,data} of streams){
    const attr=new BufferAttribute(data.subarray(0,vertexCount*size),size,normalized);
    attr.name=source.name;
    attr.setUsage(source.isInterleavedBufferAttribute?source.data.usage:source.usage);
    geometry.setAttribute(key,attr);
  }
  const at=offset=>starts[Math.min(starts.length-1,Math.floor(offset/3))];
  for(const {start,count,materialIndex} of source.groups){
    geometry.addGroup(at(start),at(start+count)-at(start),materialIndex);
  }
  const {start,count:drawCount}=source.drawRange;
  geometry.setDrawRange(at(start),drawCount===Infinity?Infinity:at(start+drawCount)-at(start));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  mesh.geometry=geometry;
  return mesh;
}
