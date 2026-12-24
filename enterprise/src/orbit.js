// Only the three static, indexed Blender exports bundled with this study.
function readShip(encoded) {
  const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const end = 20 + view.getUint32(12,true);
  const g = JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)));
  function values(id, Type, size) {
    const a=g.accessors[id], b=g.bufferViews[a.bufferView];
    if (b.byteStride || b.buffer !== 0 || a.componentType !== (size===3 ? 5126 : 5123))
      throw new Error('Unexpected buffer format. Check the export settings.');
    return new Type(bytes.buffer, end+8+(b.byteOffset||0)+(a.byteOffset||0), a.count*size);
  }
  const low=[Infinity,Infinity,Infinity], high=low.map(n=>-n);
  const parts=g.meshes[0].primitives.map(p=>{
    const pos=values(p.attributes.POSITION,Float32Array,3);
    pos.forEach((n,i)=>{low[i%3]=Math.min(n,low[i%3]);high[i%3]=Math.max(n,high[i%3]);});
    const mat=g.materials[p.material];
    return {pos,norm:values(p.attributes.NORMAL,Float32Array,3),
      indices:values(p.indices,Uint16Array,1),
      color:mat.pbrMetallicRoughness.baseColorFactor.slice(0,3),lit:!!mat.emissiveFactor};
  });
  return {parts,center:low.map((v,i)=>(v+high[i])/2),span:low.map((v,i)=>high[i]-v)};
}

function makeOrbit(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!gl) throw new Error('WebGL 2 is unavailable. Open Concepts.png for the three views.');
  const program=gl.createProgram();
  function attach(kind,source) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,'#version 300 es\n'+source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  attach(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    uniform mat3 basis;
    uniform vec3 center,scale;
    out vec3 n;
    void main(){
      gl_Position=vec4((basis*(position-center))*scale,1.);
      n=basis*normal;
    }`);
  attach(gl.FRAGMENT_SHADER,`
    precision highp float;
    in vec3 n;
    uniform vec3 color;
    uniform float glow;
    out vec4 pixel;
    void main(){
      vec3 v=normalize(gl_FrontFacing?n:-n);
      float key=max(0.,dot(v,normalize(vec3(-.48,.78,.36))));
      float rim=pow(1.-abs(v.z),3.);
      vec3 fill=vec3(.17,.21,.29)+vec3(.20,.27,.34)*max(0.,-v.x);
      vec3 light=color*(fill+key*1.06)+rim*vec3(.09,.15,.19);
      pixel=vec4(pow(mix(light,color*1.28,glow),vec3(.4545)),1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const loc=name=>gl.getUniformLocation(program,name);
  let ship, yaw=.69, pitch=.48, zoom=1, last;
  const cache=new Map();
  function display(encoded) {
    if(!cache.has(encoded)) {
      const mesh=readShip(encoded);
      for(const part of mesh.parts) {
        part.vao=gl.createVertexArray();
        gl.bindVertexArray(part.vao);
        for(const [index,data] of [part.pos,part.norm].entries()) {
          gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
          gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
          gl.enableVertexAttribArray(index);
          gl.vertexAttribPointer(index,3,gl.FLOAT,false,0,0);
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,part.indices,gl.STATIC_DRAW);
      }
      cache.set(encoded,mesh);
    }
    ship=cache.get(encoded);
    draw();
    return ship;
  }
  function draw() {
    if(!ship || !canvas.clientWidth) return;
    const density=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(canvas.clientWidth*density);
    canvas.height=Math.round(canvas.clientHeight*density);
    const w=canvas.width,h=canvas.height;
    gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
    gl.uniformMatrix3fv(loc('basis'),false,[a,-b*d,b*c, 0,c,d, -b,-a*d,a*c]);
    const size=Math.min(w*1.45,h*2.12)*zoom/Math.max(...ship.span);
    gl.uniform3f(loc('scale'),size/w,size/h,-.06);
    gl.uniform3fv(loc('center'),ship.center);
    for(const p of ship.parts){
      gl.bindVertexArray(p.vao);
      gl.uniform3fv(loc('color'),p.color);
      gl.uniform1f(loc('glow'),Number(p.lit));
      gl.drawElements(gl.TRIANGLES,p.indices.length,gl.UNSIGNED_SHORT,0);
    }
  }
  function adjust(dx,dy,z=1){
    yaw+=dx; pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+dy));
    zoom=Math.max(.35,Math.min(6,zoom*z)); draw();
  }
  const reset=(x,y)=>{yaw=x;pitch=y;zoom=1;draw();};
  byId('angle').onclick=()=>reset(.69,.48);
  byId('top').onclick=()=>reset(0,Math.PI/2);
  byId('side').onclick=()=>reset(0,0);
  byId('front').onclick=()=>reset(Math.PI/2,0);
  byId('in').onclick=()=>adjust(0,0,1.25);
  byId('out').onclick=()=>adjust(0,0,.8);
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=e;};
  canvas.onpointermove=e=>{
    if(last && last.pointerId===e.pointerId) {
      adjust((last.clientX-e.clientX)*.012,(e.clientY-last.clientY)*.012);
      last=e;
    }
  };
  canvas.onlostpointercapture=()=>{last=null;};
  canvas.onwheel=e=>{e.preventDefault();adjust(0,0,Math.exp(-e.deltaY*.001));};
  canvas.onkeydown=e=>{
    const delta={ArrowLeft:[.12,0],ArrowRight:[-.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12],'+':[0,0,1.25],'-':[0,0,.8]}[e.key];
    if(delta) {e.preventDefault();adjust(...delta);}
    if(e.key==='Home') {e.preventDefault();reset(.69,.48);}
  };
  new ResizeObserver(draw).observe(canvas);
  return display;
}
