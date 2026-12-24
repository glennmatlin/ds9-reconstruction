import * as T from 'three';

// Positions are fixed on the celestial sphere. Translating the camera
// leaves the stars at infinity, while rotating it changes the visible sky.
export function makeSky(){
  let seed=78116;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const points=[],color=[],size=[];
  for(let i=0;i<38000;i++){
    const y=2*random()-1, r=Math.sqrt(1-y*y), a=2*Math.PI*random();
    points.push(9000*r*Math.cos(a),9000*y,9000*r*Math.sin(a));
    const bright=Math.pow(random(),7);
    const heat=random();
    const f=0.23+0.72*bright;
    color.push(f*(0.78+heat*0.3),f*(0.87+0.1*heat),f*(1.14-0.35*heat));
    size.push(1.2+random()*0.9+bright*2.4+(random()>0.994?3:0));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('tint',new T.Float32BufferAttribute(color,3));
  g.setAttribute('width',new T.Float32BufferAttribute(size,1));
  const stars=new T.Points(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{dpr:{value:1}},
    vertexShader:`attribute float width; attribute vec3 tint;
      varying vec3 v; uniform float dpr;
      void main(){
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=p; gl_PointSize=width*dpr; v=tint;
      }`,
    fragmentShader:`varying vec3 v;
      void main(){
        float r=2.*length(gl_PointCoord-0.5);
        gl_FragColor=vec4(v,exp(-4.5*r*r)+0.055*(1.-smoothstep(.0,1.,r)));
      }`
  }));
  stars.frustumCulled=false;
  const sky=new T.Mesh(new T.SphereGeometry(10500,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 skyDir;
    void main(){
      skyDir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 skyDir;
      float hash(vec3 p){
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yxz+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float noise(vec3 p){
        vec3 a=floor(p);vec3 f=fract(p);f=f*f*(3.-2.*f);
        vec2 d=vec2(0.,1.);
        return mix(mix(mix(hash(a),hash(a+d.yxx),f.x),mix(hash(a+d.xyx),hash(a+d.yyx),f.x),f.y),
          mix(mix(hash(a+d.xxy),hash(a+d.yxy),f.x),mix(hash(a+d.xyy),hash(a+d.yyy),f.x),f.y),f.z);
      }
      void main(){
        vec3 d=normalize(skyDir);
        float band=dot(d,normalize(vec3(.36,1.,-.33)));
        vec3 p=d*6.5+1.5;
        float dust=.51*noise(p)+.27*noise(2.2*p)+.14*noise(4.9*p)+.08*noise(10.3*p);
        float haze=exp(-abs(band+(dust-.5)*.52)*5.7)*max(0.,dust-.28);
        vec3 dst=vec3(.009,.018,.039)+vec3(.046,.083,.14)*haze;
        dst+=vec3(.042,.027,.024)*max(dust-.29,0.);
        gl_FragColor=vec4(dst,1.);
      }`
  }));
  sky.frustumCulled=false;
  const root=new T.Group();
  root.add(sky,stars);
  return root;
}

export function lightScene(scene,renderer){
  const hemi=new T.HemisphereLight(0xf4efff,0x96b5df,0.73);
  scene.add(hemi);
  const sunlight=(color,intensity,x,y,z)=>{
    const s=new T.DirectionalLight(color,intensity);
    s.position.set(x,y,z);
    scene.add(s);
    return s;
  };
  const key=sunlight(0xffead1,3.65,-940,1110,430);
  sunlight(0x98caff,2.55,570,250,-930);
  sunlight(0xffc18b,1.18,730,-680,470);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-775,right:775,top:775,bottom:-775,near:50,far:2700});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.setScalar(renderer.capabilities.maxTextureSize>=4096 ?4096:2048);
  key.shadow.normalBias=0.48;
  key.shadow.bias=-0.00008;
}
