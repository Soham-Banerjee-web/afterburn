import {buildJet,nacelle,tail} from './airframe.js';
import * as T from './three.lib.js';
const V=T.Vector3;
export function glowTexture(){
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
 for(const [x,a] of [[0,1],[.13,.93],[.28,.46],[.6,.13],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(c);
}
export const glow=glowTexture();
export function flare(color,size,opacity=1){
 let m=new T.Sprite(new T.SpriteMaterial({map:glow,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
 m.scale.setScalar(size);return m;
}
// Tangent detail and roughness packed in one repeating texture. Filtered mip levels
// remove the subpixel grain that would otherwise shimmer on distant aircraft.
function alloyMap(){
 const pixels=new Uint8Array(256*256*4);
 let n=497;
 for(let i=0;i<256*256;i++){
  n=n*16807%2147483647;const x=i%256,y=i>>8;
  const brush=Math.sin(x*1.86+.052*Math.sin(y*.12)),r=n/2147483647;
  pixels.set([128+7*brush+6*r-3,127+6*r,248,90+14*brush+18*r],i*4);
 }
 const t=new T.DataTexture(pixels,256,256);
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
 t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;return t;
}
const alloy=alloyMap();
// Direct light uses Three's metallic workflow. A low-cost sky lobe and a
// horizon reflection keep the curved canopy readable at steep bank angles.
function finish(plates,model){
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.6,roughness:.4});
 mat.onBeforeCompile=s=>{
  s.uniforms.variant={value:model};s.uniforms.alloy={value:alloy};s.uniforms.plates={value:plates};
  s.vertexShader='attribute vec3 draft;attribute float part;varying float tag;varying vec3 localP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=draft;tag=part;');
  s.fragmentShader='uniform float variant;uniform sampler2D alloy,plates;varying vec3 localP;varying float tag;\n'+s.fragmentShader
   .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    vec3 q=localP;
    float glass=1.-step(.4,abs(tag-2.)),nozzle=step(2.5,tag),skin=1.-step(.5,tag);
    vec4 detailMap=texture2D(alloy,q.xz*.64+q.y*vec2(.27,.61));
    vec2 plateUV=vec2(abs(q.x)/8.,1.-(q.z+10.75)*.0546875);
    float etch=(texture2D(plates,plateUV).r-.5255)*skin;
    float bright=step(.48,diffuseColor.r);
    roughnessFactor=clamp(detailMap.a*.94-etch*.32-.05*nozzle,.19,.56);
    roughnessFactor=mix(roughnessFactor,.115,glass);
    metalnessFactor=mix(.61+nozzle*.28,.08,max(glass,bright));
    float recess=smoothstep(.01,.33,abs(abs(q.x)-1.15)+abs(q.y-.52));
    float occlusion=mix(.56,1.,recess)*mix(.55,1.,smoothstep(.0,.37,abs(abs(q.x)-2.22)+abs(q.y-.22)));
    if(variant>.5&&variant<1.5&&skin>.5){
     vec2 p=q.xz+vec2(.3*sin(q.z*3.4),.17*sin(q.x*2.3));
     float cloud=sin(1.36*p.x+.62*p.y)+cos(1.05*p.y-1.2*p.x)+.47*sin(p.y*3.28+p.x*.94);
     diffuseColor.rgb*=mix(.67,1.23,smoothstep(-.11,.51,cloud));
    }
    diffuseColor.rgb*=clamp(1.+etch*1.46,.42,1.5)*occlusion;
    metalnessFactor=mix(metalnessFactor,.34,skin);
    roughnessFactor=mix(roughnessFactor,.54,skin*.65);
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 dents=vec3(dFdx(etch),dFdy(etch),0.)*.128+(detailMap.rgb-vec3(.50,.50,.97))*.26;
    normal=normalize(normal+dents*(1.-glass));`)
   .replace('#include <opaque_fragment>',`
    vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.7);
    vec3 sky=mix(vec3(.012,.019,.03),vec3(.285,.39,.57),smoothstep(-.24,.22,R.y));
    vec3 solar=normalize(vec3(.48,.23,-.93));
    #if NUM_DIR_LIGHTS > 0
     solar=inverseTransformDirection(directionalLights[0].direction,viewMatrix);
    #endif
    float s=max(dot(R,solar),0.);
    float stripe=exp(-abs(R.y-.11-.056*sin(8.*R.x)) * 15.);
    vec3 bounce=sky*.32+vec3(.69,.31,.106)*(pow(s,15.)*.47+stripe*.55)+vec3(1.,.74,.48)*pow(s,80.)*.87;
    outgoingLight+=bounce*(.08+metalnessFactor*.43+.96*rim+glass*.55)*(1.-roughnessFactor)*occlusion;
    outgoingLight+=vec3(.15,.04,.002)*bright+vec3(.064,.076,.1)*nozzle*rim;
    outgoingLight=mix(outgoingLight,vec3(.011,.015,.024)+bounce*vec3(.91,.52,.21)*(.39+rim),glass);
    float panel=clamp(1.+etch*(variant==1.?1.04:1.76),.46,1.24);
    outgoingLight*=panel*(1.-.24*skin*(1.-smoothstep(.0,.43,abs(abs(q.x)-2.04))));
    outgoingLight=outgoingLight/(vec3(1.)+outgoingLight*.73);
    #include <opaque_fragment>`);
 };
 return mat;
}
export function cannonPorts(plane){
 return [-1,1].map(side=>{
  const port=plane.getObjectByName('port'+side);
  const flash=flare(0xff9830,2.22,0),core=flare(0xffedab,.92,0);
  flash.position.z=-.12;core.position.z=-.18;port.add(flash,core);
  return {port,flash,core,side,lit:0};
 });
}
export function airframe(hostile=false,model=0){return buildJet(hostile,model,finish,flare)}
// A local axial billboard integrates the projected glow across the exhaust plume.
// Narrow shock cells live inside a longer, turbulent mixing layer.
const exhaustVS=`
varying vec2 st;
void main(){
 st=uv;
 vec3 axis=normalize(modelViewMatrix[2].xyz);
 vec3 side=normalize(vec3(-axis.y,axis.x,.000001));
 vec4 p=modelViewMatrix*vec4(0.,0.,uv.y,1.);
 p.xyz+=side*(uv.x-.5)*2.68;
 gl_Position=projectionMatrix*p;
}`;
const exhaustFS=`
varying vec2 st;
uniform float power,clock;
float noise(vec2 x){
 vec2 k=floor(x),s=fract(x);s=s*s*(3.-2.*s);
 vec4 h=fract(sin(dot(k,vec2(43.1,91.7))+vec4(0.,43.1,91.7,134.8))*1731.1);
 return mix(mix(h.x,h.y,s.x),mix(h.z,h.w,s.x),s.y);
}
void main(){
 float t=st.y;
 float a=clock*16.;
 float w=(st.x-.5)*2.68;
 float swirl=noise(vec2(w*4.,t*13.-a));
 float eddy=noise(vec2(w*13.-a*.25,t*21.-a*2.));
 float u=t*(1.+t*(swirl-.5)*.34);
 float pulse=.92+.08*sin(29.*t-2.*clock);
 float radius=.512*(1.-.27*u)*pulse;
 float r=abs(w+(swirl-.5)*.24*u*u)/radius;
 float flame=exp(-r*r*(.92+u*.46));
 float core=exp(-r*r*1.64)*(1.-smoothstep(.078,.42,u));
 float diamond=pow(max(0.,cos(32.*u-1.1+u*u*12.)),3.)*exp(-r*r*3.2);
 float decay=(1.-smoothstep(.13,1.,u))*smoothstep(0.,.033,t);
 float turb=mix(1.,.25+.75*eddy+swirl*.52,u);
 vec3 heat=mix(vec3(.13,.27,1.),vec3(1.,.42,.119),smoothstep(.025,.5,u));
 heat=mix(heat,vec3(1.,.29,.11),smoothstep(.51,.88,u));
 vec3 plume=flame*heat*(.64+power*.39)+core*vec3(.92,1.,1.2);
 plume+=diamond*vec3(.46,.43,.53)*(1.-u)*.86;
 plume+=vec3(.93,.29,.086)*exp(-r*r*3.6)*smoothstep(.16,.51,u);
 plume+=mix(vec3(.09,.12,.4),vec3(.32,.086,.014),smoothstep(.0,.4,u))*exp(-r*r*.34);
 gl_FragColor=vec4(plume*turb,decay*(.76+power*.32));
}`;
export function engines(plane){
 const jets=[];
 for(const side of [-1,1]){
  const root=new T.Group();root.position.set(nacelle[plane.userData.model]*side,.015,tail[plane.userData.model]-.125).multiply(new T.Vector3(...plane.userData.scale));plane.add(root);
  const uniforms={power:{value:0},clock:{value:0}};
  const jet=new T.Mesh(new T.PlaneGeometry(2.8,1),new T.ShaderMaterial({
   uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
   vertexShader:exhaustVS,fragmentShader:exhaustFS}));
  jet.material.forceSinglePass=true;jet.userData.plume=true;jet.frustumCulled=false;
  const hot=flare(0x486cff,2.72),core=flare(0xc0f5ff,1.18),aura=flare(0xff803f,2.5);
  hot.position.z=.26;core.position.z=.14;
  root.add(jet,hot,core,aura);jets.push({jet,hot,aura,core,side,uniforms});
 }
 return (speed,time)=>{
  const power=Math.max(0,Math.min(1,(speed-128)/210));
  for(const {jet,hot,aura,core,side,uniforms} of jets){
   const flicker=.971+.018*Math.sin(time*81+side)+.011*Math.sin(time*123);
   jet.scale.z=(1.66+power*5.84)*flicker;
   uniforms.power.value=power;uniforms.clock.value=time+side*.4;
   core.material.opacity=.67+.33*power;hot.scale.setScalar(1.78+1.57*power);if(plane.userData.model===1){hot.scale.y*=.46;core.scale.y=.62}
   hot.material.opacity=.32+power*.32;
   aura.position.z=jet.scale.z*.53;aura.material.opacity=.06+.16*power;
  }
 };
}
