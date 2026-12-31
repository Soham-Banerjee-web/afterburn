import * as T from './three.lib.js';

// Tileable trilinearly filtered density. A second, smaller octave erodes cloud edges.
function volumeNoise(){
 let h=719,bytes=new Uint8Array(64**3);
 for(let i=0;i<bytes.length;i++){
  h=h*16807%2147483647;bytes[i]=h>>>23;
 }
 const t=new T.Data3DTexture(bytes,64,64,64);
 t.format=T.RedFormat;t.wrapR=t.wrapS=t.wrapT=T.RepeatWrapping;
 t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
const vertex=`
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const cameraGL=`
varying vec2 st;
uniform vec3 eye,ahead,rightAxis,upAxis,sun;
uniform float clock,dusk;
vec3 viewRay(){
 vec2 screen=st*2.-1.;
 return normalize(ahead+rightAxis*screen.x+upAxis*screen.y);
}
vec2 slab(vec3 dir){
 float dy=abs(dir.y)<.0001?.0001:dir.y;
 vec2 cuts=(vec2(2020.,3420.)-eye.y)/dy;
 return vec2(max(48.,min(cuts.x,cuts.y)),min(15500.,max(cuts.x,cuts.y)));
}
`;
const volumeGL=cameraGL+`
uniform highp sampler3D field;
float cloud(vec3 pos){
 float y=(pos.y-2020.)/1400.;
 float height=smoothstep(.0,.24,y)*(1.-smoothstep(.52,1.,y));
 vec3 uv=(pos+vec3(1153.-clock*14.,425.,79.-clock*3.))/vec3(1470.,802.,1210.);
 float base=textureLod(field,(uv+.5)/64.,0.).r;
 float mid=textureLod(field,(uv*2.15+2.31)/64.,0.).r;
 float fine=textureLod(field,(uv*5.8+vec3(0.,.5,clock*.015))/64.,0.).r;
 float billow=textureLod(field,(uv*14.5+.1)/64.,0.).r;
 float shape=.55*base+.24*mid+.145*fine+.065*billow;
 return smoothstep(.548,.754,shape-(1.-height)*.34);
}
void main(){
 vec3 dir=viewRay();
 vec2 t=slab(dir);
 if(t.x>=t.y){gl_FragColor=vec4(0.);return;}
 float ds=(t.y-t.x)/float(STEPS);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
 float depth=t.x+ds*(.205+.59*jitter);
 float cosTheta=max(dot(dir,sun),0.);
 float halo=pow(cosTheta,9.);
 float beam=pow(cosTheta,80.);
 float trans=1.;
 vec3 sum=vec3(0.);
 for(int i=0;i<STEPS;i++){
  vec3 p=eye+dir*depth;
  float density=cloud(p)*(1.-smoothstep(8300.,15500.,depth));
  if(density>.004){
   float shade=cloud(p+sun*225.)*.76+cloud(p+sun*555.)*.42;
   float light=exp(-2.15*shade);
   float y=clamp((p.y-2020.)/1400.,0.,1.);
   vec3 ambient=mix(vec3(.33,.411,.528),vec3(.82,.883,.95),y);
   vec3 scatter=ambient+light*vec3(1.,.796,.58)*(.35+.45*halo+.35*beam);
   scatter+=vec3(.32,.159,.067)*halo*(1.-density*.49);
   float opacity=1.-exp(-density*ds*.0047);
   sum+=scatter*opacity*trans*mix(vec3(.96,.948,.999),vec3(.52,.39,.57),dusk);
   trans*=1.-opacity;
   if(trans<.025)break;
  }
  depth+=ds;
 }
 gl_FragColor=vec4(sum,1.-trans);
}`;
const layerGL=cameraGL+`
uniform sampler2D clouds;
uniform vec2 clipPlanes;
void main(){
 vec3 ray=viewRay();
 // Reconstruct the low-resolution volume from a small neighborhood.
 vec2 px=.94/vec2(textureSize(clouds,0));
 vec4 cloud=texture2D(clouds,st)*.28;
 cloud+=(texture2D(clouds,st+px)+texture2D(clouds,st-px)
        +texture2D(clouds,st+vec2(px.x,-px.y))+texture2D(clouds,st+vec2(-px.x,px.y)))*.18;
 if(cloud.a<.002)discard;
 float z=max(32.,slab(ray).x*dot(ahead,ray));
 float n=clipPlanes.x,f=clipPlanes.y;
 gl_FragDepth=f/(f-n)*(1.-n/z);
 gl_FragColor=vec4(cloud.rgb/max(.002,cloud.a),cloud.a);
}`;
const shaftGL=cameraGL+`
uniform highp sampler3D field;
uniform vec2 solar;
uniform sampler2D clouds,blocked;
uniform float aspect,brightness;
void main(){
 vec2 off=st-solar;
 float dist=length(off*vec2(aspect,1.));
 if(dist>.94)discard;
 // Integrate light from the solar disc through breaks in the skyline.
 float energy=0.,weight=0.;
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
 for(int i=0;i<RAYS;i++){
  float t=(float(i)+jitter)/float(RAYS);
  float along=.014+.976*t*t;
  vec2 uv=solar+off*along;
  float transmission=(1.-texture2D(clouds,uv).a)*(1.-texture2D(blocked,uv).r);
  float w=.28+exp(-2.2*along)*smoothstep(0.,.11,along);
  energy+=transmission*transmission*w;
  weight+=w;
 }
 float spread=1.-smoothstep(.035,.87,dist);
 // Sample small-scale mist along the solar tangent plane. World axes
 // keep the streaks attached to the sky during rolls and camera changes.
 vec3 ray=viewRay();
 vec3 tangent=ray-sun*dot(ray,sun);
 vec3 radial=tangent/max(.001,length(tangent));
 vec3 drift=vec3(clock*.055,0.,clock*.022);
 float broad=textureLod(field,(radial*11.+drift+22.)/64.,0.).r;
 float narrow=textureLod(field,(radial*37.+drift*2.+7.)/64.,0.).r;
 float gaps=smoothstep(.22,.79,.63*broad+.37*narrow);
 float breakup=mix(.72,.18+1.55*gaps,smoothstep(.03,.16,dist));
 float scattering=pow(energy/weight,1.42)*spread*brightness*breakup;
 gl_FragColor=vec4(scattering,0.,0.,1.);
}`;
const compositeGL=`
varying vec2 st;
uniform sampler2D beams,blocked;
uniform float dusk;
void main(){
 vec2 px=.85/vec2(textureSize(beams,0));
 float e=texture2D(beams,st).r*.32;
 e+=.17*(texture2D(beams,st+px).r+texture2D(beams,st-px).r+
          texture2D(beams,st+vec2(px.x,-px.y)).r+texture2D(beams,st+vec2(-px.x,px.y)).r);
 vec3 tint=mix(vec3(1.,.79,.49),vec3(1.,.43,.22),dusk);
 gl_FragColor=vec4(tint*e*mix(.23,.44,texture2D(blocked,st).r),1.);
}`;
function quad(parent,uniforms,fragmentShader,extra={}){
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  vertexShader:vertex,fragmentShader,uniforms,depthWrite:false,depthTest:false,...extra
 }));
 mesh.frustumCulled=false;parent.add(mesh);return mesh;
}
export function atmosphere(scene,low,sun,islands,dusk){
 const volume=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
 const mask=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
 const compute=new T.Scene(),blockers=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const occMat=new T.MeshBasicMaterial({color:0xffffff,depthWrite:false,depthTest:false});
 const terrain=islands.map(({m,coarse})=>{
  const g=new T.BufferGeometry();g.setIndex(coarse);g.setAttribute('position',m.geometry.attributes.position);
  const proxy=new T.Mesh(g,occMat);blockers.add(proxy);return {m,proxy};
 });
 // Share the collision meshes for architecture, bridges, ships, rotor blades
 // and cliff silhouettes. Do not copy effects, aircraft or the sky dome.
 occMat.side=T.DoubleSide;
 let cloudMask;
 scene.traverse(m=>{
  if(m.userData.cloudTower){
   // Share the drifting 3D density texture with the colour pass.
   cloudMask??=new T.ShaderMaterial({
    vertexShader:m.material.vertexShader,fragmentShader:m.material.fragmentShader,
    uniforms:m.material.uniforms,side:T.BackSide,transparent:true,depthTest:false,
    depthWrite:false,defines:{OCCLUSION:1,SAMPLES:low?10:17}
   });
   const proxy=new T.Mesh(m.geometry,cloudMask);proxy.matrixAutoUpdate=false;
   blockers.add(proxy);terrain.push({m,proxy});return;
  }
  if(!m.isMesh||!m.userData.bay)return;
  const proxy=new T.Mesh(m.geometry,occMat);
  proxy.matrixAutoUpdate=false;blockers.add(proxy);
  terrain.push({m,proxy});
 });
 const beams=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
 const scatter=new T.Scene();
 const uniforms={dusk,beams:{value:beams.texture}};
 for(const [k,value] of Object.entries({clock:0,field:volumeNoise(),sun,eye:new T.Vector3(),ahead:new T.Vector3(),rightAxis:new T.Vector3(),upAxis:new T.Vector3(),solar:new T.Vector2(),aspect:1,brightness:1,clouds:volume.texture,blocked:mask.texture,clipPlanes:new T.Vector2()}))uniforms[k]={value};
 quad(compute,uniforms,volumeGL,{defines:{STEPS:low?14:24}});
 const layer=quad(scene,uniforms,layerGL,{transparent:true,depthTest:true});
 layer.renderOrder=-90;
 quad(scatter,uniforms,shaftGL,{defines:{RAYS:low?22:42}});
 const shafts=quad(scene,uniforms,compositeGL,{transparent:true,blending:T.AdditiveBlending});
 shafts.renderOrder=-60;
 const size=new T.Vector2(),solar=new T.Vector3();
 return (renderer,cam,time)=>{
  cam.updateMatrixWorld();
  renderer.getDrawingBufferSize(size);
  const scale=Math.min(.57,Math.sqrt((low?59000:144000)/(size.x*size.y)));
  const w=Math.max(1,Math.floor(size.x*scale)),h=Math.max(1,Math.floor(size.y*scale));
  volume.setSize(w,h);mask.setSize(w,h);beams.setSize(w,h);
  uniforms.clock.value=time;
  uniforms.clipPlanes.value.set(cam.near,cam.far);
  uniforms.eye.value.copy(cam.position);
  const depth=uniforms.ahead.value.set(0,0,-1).applyQuaternion(cam.quaternion);
  const v=Math.tan(cam.fov*Math.PI/360);
  uniforms.rightAxis.value.set(cam.aspect*v,0,0).applyQuaternion(cam.quaternion);
  uniforms.upAxis.value.set(0,v,0).applyQuaternion(cam.quaternion);
  const alignment=depth.dot(sun);
  shafts.visible=alignment>.48;
  // Render the absorbing volume and coarse silhouette mask before the main scene.
  renderer.setRenderTarget(volume);renderer.render(compute,ortho);
  if(shafts.visible){
   solar.copy(cam.position).addScaledVector(sun,9500).project(cam);
   uniforms.solar.value.set(.5+solar.x*.5,.5+solar.y*.5);
   uniforms.aspect.value=cam.aspect;
   uniforms.brightness.value=Math.max(0,Math.min(1,(alignment-.48)*3.1))*
    Math.max(0,1-1.8*Math.max(0,Math.abs(solar.x)-1,Math.abs(solar.y)-1));
   for(const {m,proxy} of terrain){proxy.visible=m.visible&&m.parent.visible;
    if(proxy.matrixAutoUpdate)proxy.position.copy(m.position);
    else if(proxy.visible){m.updateWorldMatrix(true,false);proxy.matrix.copy(m.matrixWorld);proxy.matrixWorldNeedsUpdate=true}
   }
   renderer.setRenderTarget(mask);renderer.render(blockers,cam);
   renderer.setRenderTarget(beams);renderer.render(scatter,ortho);
  }
  renderer.setRenderTarget(null);
 };
}
