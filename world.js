import * as T from './three.lib.js';
const V=T.Vector3,clamp=x=>Math.min(1,Math.max(0,x)),span=36000;
let seed=2012;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const field=Uint8Array.from({length:65536},()=>rand()*256);
const sample=(i,j)=>field[(i&255)+((j&255)<<8)]/255;
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y);
 let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);
 return (sample(i,j)*(1-a)+sample(i+1,j)*a)*(1-b)+(sample(i,j+1)*(1-a)+sample(i+1,j+1)*a)*b;
}
function terrain(u,v,h,s){
 let x=u*3+s,y=v*3+71;
 let ridges=0;
 for(let i=0,w=.56;i<6;i++,w*=.53){
   ridges+=w*(1-Math.abs(2*noise(x,y)-1));
   const a=x;x=1.74*x+1.1*y;y=1.74*y-1.1*a;
 }
 const slope=1-Math.hypot(u,v);
 return h*((.18+ridges*1.32)*Math.max(0,slope+.09)-.18+(.5-noise(u*5,v*5+s))*.24);
}
const vertex=`
varying vec3 wp;
void main(){
 wp=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const base=`
varying vec3 wp;
uniform vec3 sun;
uniform float time;
uniform sampler2D tex;
float n(vec2 p){return texture2D(tex,p/256.).r;}
vec3 horizon(vec3 d){
 return mix(vec3(.69,.79,.86),vec3(1.,.765,.53),pow(max(0.,dot(sun,d)),4.));
}`;
const skyShader=base+`
void main(){
 vec3 d=normalize(wp-cameraPosition);
 float s=max(0.,dot(d,sun));
 float y=max(.0,d.y);
 vec3 col=mix(horizon(d), vec3(.09,.29,.52),1.-exp(-4.3*y));
 vec2 p=d.xz*2.2/(y+.045)+time*.007;
 float cloud=n(p)*.5+n(p*2.5)*.25+n(p*6.)*.13+n(p*13.)*.075+n(p*30.)*.045;
 float light=smoothstep(.51,.74,cloud);
 col=mix(col,mix(vec3(.99,.975,.91),vec3(.59,.68,.78),light)+vec3(.28,.09,.01)*s*s,smoothstep(.46,.67,cloud)*smoothstep(.015,.17,y)*.88);
 col+=vec3(.43,.27,.14)*pow(s,22.)+vec3(.7,.56,.38)*pow(s,250.)+vec3(1.)*smoothstep(.99967,.99986,s);
 gl_FragColor=vec4(col,1.);
}`;
const seaShader=base+`
void main(){
 vec3 view=wp-cameraPosition;
 vec3 d=normalize(view);
 float dist=length(view);
 vec2 p=wp.xz*vec2(.043,.15);
 float a=n(p*.125+time*.2)*.42+n(p+time*.34)*.27+n(p*4.2-time*.76)*.21+n(p*14.+time)*.1;
 float rough=a-.5;
 float f=pow(1.-abs(d.y),3.);
 vec3 col=mix(vec3(.035,.205,.28),vec3(.28,.5,.614),f)+vec3(.18,.28,.35)*rough;
 vec3 r=reflect(d,normalize(vec3(rough*.42,1.,rough*.82)));
 float sunHit=max(0.,dot(r,sun));
 col+=vec3(1.,.72,.42)*(.24*pow(sunHit,18.)+.45*pow(sunHit,125.)+2.*pow(sunHit,1700.));
 gl_FragColor=vec4(mix(col,horizon(d),smoothstep(500.,16800.,dist)),1.);
}`;
function cloudTexture(){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(256,128);
 for(let j=0;j<128;j++)for(let i=0;i<256;i++){
  const x=i/128-1,y=j/64-1,t=(j*256+i)*4;
  const a=noise(x*4,y*3)*.52+noise(x*9,y*6)*.28+noise(x*23,y*12)*.14+noise(x*60,y*31)*.06;
  const z=clamp(1.16-y*.24-a*.36);
  img.data.set([255*z,248*z+5,244*z+11,255*clamp((1-Math.hypot(x,y))*(a*2+.1)-.26)],t)
 }
 ctx.putImageData(img,0,0);return new T.CanvasTexture(canvas);
}
export function makeWorld(scene,low){
 const sun=new V(.49,.276,-.93).normalize();
 const key=new T.DirectionalLight(0xffdfb1,2.65);key.position.copy(sun);
 scene.add(key,new T.HemisphereLight(0xe5f3ff,0x6689ae,1.78));
 scene.fog=new T.FogExp2(0xb1cce1,.000117);
 const tex=new T.DataTexture(field,256,256,T.RedFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const uniforms={sun:{value:sun},tex:{value:tex},time:{value:0}};
 const material=(fragmentShader,side)=>new T.ShaderMaterial({vertexShader:vertex,fragmentShader,side,uniforms});
 const sky=new T.Mesh(new T.SphereGeometry(29000,32,20),material(skyShader,T.BackSide));
 const ocean=new T.Mesh(new T.PlaneGeometry(51000,51000).rotateX(-Math.PI/2),material(seaShader,T.DoubleSide));
 scene.add(sky,ocean);
 const islands=[],clouds=[],mat=new T.MeshPhongMaterial({vertexColors:true,shininess:2,specular:0x050505});
 mat.onBeforeCompile=s=>{
  s.uniforms.roughMap={value:tex};
  s.vertexShader='varying vec3 wc;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwc=position;');
  s.fragmentShader='varying vec3 wc;uniform sampler2D roughMap;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=wc.xz+wc.y*vec2(.72,.31);
   float a=texture2D(roughMap,p*.00032).r*.47+texture2D(roughMap,p*.0016).r*.31+texture2D(roughMap,p*.005).r*.22;
   diffuseColor.rgb*=.23+1.54*a;
   diffuseColor.rgb=mix(vec3(.56,.74,.74),diffuseColor.rgb,smoothstep(0.,10.,wc.y));`);
 };
 function island(x,z,rx,rz,peak){
  const N=rx>1900?(low?78:116):(low?42:68),s=rand()*100;
  const g=new T.PlaneGeometry(rx*2,rz*2,N,N).rotateX(-Math.PI/2),vert=g.attributes.position;
  for(let i=0;i<vert.count;i++)vert.setY(i,terrain(vert.getX(i)/rx,vert.getZ(i)/rz,peak,s));
  g.computeVertexNormals();
  const colors=[],c=new T.Color(),stone=new T.Color(0x918779),pine=new T.Color(0x294c43),sand=new T.Color(0xb9ad8d),snow=new T.Color(0xe1e7e9);
  for(let i=0;i<vert.count;i++){
   const y=vert.getY(i),ny=g.attributes.normal.getY(i),patch=noise(vert.getX(i)*.008,vert.getZ(i)*.008);
   c.set(0x424959).lerp(stone,patch);
   c.lerp(pine,clamp((ny-.64)*4)*clamp((1200-y)/440));
   c.lerp(sand,clamp((38-y)/34));
   c.lerp(snow,clamp((y-1140+patch*240)/220)*clamp((ny-.49)*3.2));
   // Bake relief shadows from the low sun into the rock colors.
   let shadow=0;
   for(let step=2;step<=22;step+=2){
    let dx=Math.round(step*.53*rz/rx);
    if(i%(N+1)+dx>N||i<step*(N+1))break;
    shadow=Math.max(shadow,(vert.getY(i-step*(N+1)+dx)-y)*N/(step*2*rz)-.32);
   }
   c.multiplyScalar(1-.47*clamp(shadow*2));
   colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const m=new T.Mesh(g,mat);m.position.set(x,0,z);scene.add(m);
  const coarse=[];
  for(let j=0;j<N;j+=2)for(let i=0;i<N;i+=2){
   const k=j*(N+1)+i,b=k+2*(N+1);
   coarse.push(k,b,k+2,b,b+2,k+2);
  }
  const detail=g.index;g.setIndex(coarse);
  islands.push({m,rx,rz,N,vert,detail,coarse:g.index});
 }
 island(-2900,-3900,2550,3600,1630);island(3650,-5700,2930,4300,1850);
 island(1100,-2450,700,895,510);island(-600,-8500,1760,2440,1350);
 island(-3900,2100,2900,1900,930);island(4600,1500,2020,2350,990);
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
  if((Math.abs(i)<=1&&j>=-2&&j<=0)||rand()<.14)continue;
  island(i*4800+rand()*1600-800,j*4900+rand()*1400-700,1200+rand()*2450,1300+rand()*2500,500+rand()*1970);
 }
 const fluff=cloudTexture();
 for(let i=0;i<(low?60:115);i++){
  const m=new T.Sprite(new T.SpriteMaterial({map:fluff,opacity:.64,transparent:true,depthWrite:false}));
  const w=850+rand()*3450;
  m.scale.set(w,w*(.12+rand()*.17),1);
  m.position.set((rand()-.5)*span,rand()<.45?440+rand()*600:2060+rand()*750,(rand()-.5)*span);
  clouds.push(m);scene.add(m);
 }
 function wrap(m,p){
  m.position.x-=span*Math.round((m.position.x-p.x)/span);
  m.position.z-=span*Math.round((m.position.z-p.z)/span);
 }
 return {
  update(p,t){
   sky.position.copy(p);ocean.position.set(p.x,0,p.z);uniforms.time.value=t;
   for(const {m,detail,coarse} of islands){
    wrap(m,p);const dist=m.position.distanceToSquared(p);
    m.visible=dist<2.45e8;m.geometry.setIndex(dist>5.8e7?coarse:detail);
   }
   for(const m of clouds){wrap(m,p);m.visible=m.position.distanceToSquared(p)<1.7e8}
  },
  ground(p){
   let h=0;
   for(const {m,rx,rz,N,vert} of islands){
    const x=(1+(p.x-m.position.x)/rx)*N*.5,z=(1+(p.z-m.position.z)/rz)*N*.5;
    if(x<0||z<0||x>=N||z>=N)continue;
    const k=Math.floor(z)*(N+1)+Math.floor(x),a=x%1,b=z%1;
    const u=vert.getY(k+1),v=vert.getY(k+N+1);
    h=Math.max(h,a+b<1?vert.getY(k)*(1-a-b)+u*a+v*b:vert.getY(k+N+2)*(a+b-1)+u*(1-b)+v*(1-a));
   }
   return h;
  }
 };
}
