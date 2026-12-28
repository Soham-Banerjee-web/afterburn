import {region} from './regions.js';
import {bay} from './bay.js';
import {atmosphere} from './atmosphere.js';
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
 const warpX=noise(u*2.8+s,v*2.5)-.5,warpY=noise(v*3.1,u*2.8+s+18)-.5;
 let x=u*2.55+s+warpX*.57,y=v*2.65+71+warpY*.56;
 let ridges=0,feedback=1;
 // A ridged multifractal. Successive octaves add most of their detail along crests.
 for(let i=0,w=.56;i<7;i++,w*=.505){
   const ridge=(1-Math.abs(2*noise(x,y)-1))**2*feedback;
   ridges+=w*ridge;
   feedback=.24+.76*clamp(ridge*2.1);
   const a=x;x=1.82*x+1.03*y+11;y=1.82*y-1.03*a-5;
 }
 const falloff=Math.max(0,1-Math.hypot(u+warpX*.095,v+warpY*.09));
 const base=Math.pow(falloff,1.43);
 return h*((.58+ridges*1.18)*base-.099+(.5-noise(u*5,v*5+s))*.14);
}
function forestFactory(low,map){
 const crown=T.mergeGeometries(map===3||map===1?[
  new T.SphereGeometry(.53,5,4).scale(1,.68,1).translate(0,.72,0),
  new T.CylinderGeometry(.04,.077,.76,4,1,true).translate(0,.34,0)
 ]:[
  new T.ConeGeometry(.28,.64,5,1,true).translate(0,.45,0),
  new T.ConeGeometry(.211,.64,5,1,true).translate(0,.68,0),
  new T.CylinderGeometry(.031,.052,.43,4,1,true).translate(0,.105,0)
 ]);
 const leaves=new T.MeshLambertMaterial({side:T.DoubleSide});
 // Approximate light transmitted through backlit foliage.
 leaves.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 lightDir=normalize(mat3(viewMatrix)*vec3(.44,.24,-.93));
   float thin=pow(max(0.,dot(-normalize(vViewPosition),lightDir)),4.)*max(0.,-dot(lightDir,normal));
   outgoingLight+=diffuseColor.rgb*vec3(1.5,1.32,.55)*thin;
   #include <opaque_fragment>`);
 };
 const matrix=new T.Matrix4(),shade=new T.Color();
 let state=841;
 const random=()=>{state=state*16807%2147483647;return state/2147483647};
 return ({m,rx,rz,N,vert})=>{
  const trees=[],normal=m.geometry.attributes.normal;
  const trials=Math.floor(Math.min(low?2400:6600,rx*rz/(low?780:395)));
  // Barycentric placement on the two actual rendered triangles within each terrain cell.
  for(let i=0;i<trials;i++){
   const cx=random()*N,cz=random()*N;
   // Scatter small stands of trees around a seed, resampling the slope at each trunk.
   const count=low?2:3;
   for(let j=0;j<count;j++){
   let x=cx+(random()-.5)*N*36/rx,z=cz+(random()-.5)*N*36/rz;
   if(x<0||z<0||x>=N||z>=N)continue;
   const a=x%1,b=z%1,k=Math.floor(x)+Math.floor(z)*(N+1);
   if(normal.getY(k)<(map===3?.43:.69))continue;
   const p=vert.getY(k+1),q=vert.getY(k+N+1);
   const y=a+b<1?vert.getY(k)*(1-a-b)+p*a+q*b:vert.getY(k+N+2)*(a+b-1)+p*(1-b)+q*(1-a);
   if(y<12||y>(map===3?1600:860))continue;
   x=(2*x/N-1)*rx;z=(2*z/N-1)*rz;
   if(map!==3&&noise(x*.0038+13,z*.0049)<.34+y*.00031)continue;
   trees.push(x,y-1,z,(11+random()*21)*(map===3?1.95:1));
   }
  }
  if(!trees.length)return null;
  const grove=new T.InstancedMesh(crown,leaves,trees.length/4);
  for(let j=0;j<trees.length;j+=4){
   const h=trees[j+3],width=h*(.81+random()*.56);
   matrix.makeScale(width,h,width);matrix.setPosition(trees[j],trees[j+1],trees[j+2]);
   grove.setMatrixAt(j/4,matrix);
   shade.setRGB(.021+random()*.032,.058+random()*.08,.043+random()*.027);
   if(map===3)shade.setRGB(.02+random()*.11,.12+random()*.15,.035);
   if(map===1)shade.setRGB(.12+random()*.25,.035,.32+random()*.32);
   grove.setColorAt(j/4,shade);
  }
  m.add(grove);return grove;
 };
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
uniform float time,dusk,biome;
uniform sampler2D tex;
float n(vec2 p){return texture2D(tex,p/256.).r;}
vec3 horizon(vec3 d){
 if(biome>1.5)return mix(vec3(.59,.84,.89),vec3(1.,.86,.67),pow(max(0.,dot(sun,d)),5.));
 if(biome>.5)return mix(vec3(.25,.49,.72),vec3(.99,.39,.68),pow(max(0.,dot(sun,d)),4.));
 return mix(mix(vec3(.57,.49,.74),vec3(1.,.54,.41),pow(max(0.,dot(sun,d)),3.)),vec3(.17,.125,.39)+vec3(.51,.1,.23)*pow(max(0.,dot(sun,d)),4.),dusk);
}`;
const skyShader=base+`
void main(){
 vec3 d=normalize(wp-cameraPosition);
 float s=max(0.,dot(d,sun));
 float y=max(.0,d.y);
 vec3 col=mix(horizon(d), mix(vec3(.055,.107,.35),vec3(.022,.024,.108),dusk),1.-exp(-3.45*y));
 if(biome>1.5)col=mix(horizon(d),vec3(.045,.32,.62),1.-exp(-3.9*y));
 if(biome>.5&&biome<1.5){
  vec3 axis=normalize(vec3(-.42,.32,-1.));
  vec3 q=d-axis;
  float disc=length(q)/.175;
  vec2 tilt=mat2(.91,-.42,.42,.91)*q.xy;
  float ann=length(tilt*vec2(1.,4.7));
  float rings=(1.-smoothstep(.057,.059,abs(ann-.275)))*(.44+.38*sin(ann*350.));
  vec3 gas=mix(vec3(.36,.19,.62),vec3(1.,.7,.89),.6+.24*sin(tilt.y*74.+n(tilt*14.)*3.)+.08*cos(tilt.y*285.));
  col=mix(col,gas*(.78+q.x),1.-smoothstep(.988,1.,disc));
  if(disc>1.||tilt.y<0.)col=mix(col,vec3(.89,.65,.97),rings);
  col+=vec3(.24,.17,.36)*exp(-abs(disc-1.)*12.);
 }
 vec2 p=d.xz*2.2/(y+.045)+time*.007;
 float cloud=n(p)*.5+n(p*2.5)*.25+n(p*6.)*.13+n(p*13.)*.075+n(p*30.)*.045;
 float light=smoothstep(.51,.74,cloud);
 col=mix(col,mix(vec3(.99,.975,.91),vec3(.59,.68,.78),light)*mix(vec3(1.,.73,.8),vec3(.52,.35,.61),dusk)+vec3(.28,.09,.01)*s*s,smoothstep(.48,.7,cloud)*smoothstep(.015,.17,y)*.43);
 col+=vec3(.29,.16,.063)*pow(s,21.)+vec3(.59,.39,.23)*pow(s,410.)+vec3(1.)*smoothstep(.99967,.99986,s);
 gl_FragColor=vec4(col,1.);
}`;
const seaShader=base+`
uniform sampler2D harbor;
uniform vec2 viewSize;
float swell(vec2 p,vec2 wind,float k,float amplitude,inout vec2 slope){
 float phase=dot(p,wind)*k-time*sqrt(9.81*k);
 // Attenuate short waves before they fall below the pixel footprint.
 amplitude*=1.-smoothstep(.8,3.1,fwidth(phase));
 slope+=wind*(cos(phase)+.22*cos(2.*phase))*k*amplitude;
 return amplitude*sin(phase);
}
void main(){
 vec3 view=wp-cameraPosition;
 vec3 d=normalize(view);
 float dist=length(view);
 vec2 p=wp.xz;
 vec2 slope=vec2(0.);
 vec2 drift=vec2(1.2,.64)*time;
 vec2 eddy=(p-drift)*.004;
 vec2 sea=p+92.*(vec2(n(eddy),n(eddy.yx+7.2))-.5)+25.*(vec2(n(eddy*3.4),n(eddy.yx*3.4-3.2))-.5);
 float wave=swell(sea,vec2(.8,.6),.036,.98,slope);
 wave+=swell(sea,vec2(.94,-.34),.078,.42,slope);
 wave+=swell(sea,vec2(.34,.94),.166,.22,slope);
 wave+=swell(sea,vec2(-.51,.86),.113,.27,slope);
 wave+=swell(sea,vec2(.72,.69),.24,.108,slope);
 vec2 chop=(p-drift)*vec2(.27,.58);
 vec2 ripple=vec2(n(chop),n(chop.yx+vec2(31.,4.)))-.5;
 ripple+=.47*(vec2(n(chop*3.7+time),n(chop.yx*4.1-time))-.5);
 ripple+=.56*(vec2(n(chop*.16),n(chop.yx*.19+6.3))-.5);
 slope=slope*mix(1.,.12,smoothstep(320.,6000.,dist))+ripple*.32;
 vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 r=reflect(d,normal);
 float fresnel=.035+.965*pow(1.-clamp(dot(-d,normal),0.,1.),4.6);
 float light=max(0.,dot(r,sun));
 float coverage=n((p-drift)*.005);
 vec3 deep=mix(vec3(.018,.135,.206),vec3(.033,.33,.392),coverage*.53+wave*.04+.14);
 vec3 env=mix(horizon(d),vec3(.135,.37,.59),smoothstep(.04,.68,r.y));
 vec3 col=mix(deep,env,.12+.76*fresnel);
 float foam=smoothstep(1.08,1.94,wave+(.5-n(chop*.41))*.94)*smoothstep(.46,.79,n(chop));
 col=mix(col,vec3(.84,.94,.98),foam*(1.-smoothstep(400.,3400.,dist)));
 col+=vec3(1.,.68,.35)*(.23*pow(light,15.)+.47*pow(light,130.)+2.8*pow(light,1250.));
 vec2 uv=gl_FragCoord.xy/viewSize;
 vec2 bend=slope*vec2(.061,.194);
 vec3 reflected=texture2D(harbor,clamp(uv+bend,.001,.999)).rgb;
 col*=mix(vec3(.74,.83,1.),vec3(.28,.3,.68),dusk);
 if(biome>1.5)col=mix(col,biome>2.5?vec3(.047,.49,.39):vec3(.016,.32,.52),.29);
 if(biome>.5&&biome<1.5)col+=vec3(.075,.035,.22);
 float mask=smoothstep(.008,.045,dot(reflected,vec3(1.)));
 col=mix(col,reflected*vec3(.91,.87,.99),mask*(.54+.34*fresnel));
 gl_FragColor=vec4(mix(col,horizon(d),smoothstep(1550.,15700.,dist)),1.);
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
export function makeWorld(scene,low,gpu=true,map=0){
 seed=1301+map*35;
 const sun=new V(.49,.276,-.93).normalize();
 const key=new T.DirectionalLight(0xffdfb1,2.65);key.position.copy(sun);
 scene.add(key,new T.HemisphereLight(0xe5f3ff,0x6689ae,1.78));
 scene.fog=new T.FogExp2(0xb997be,.000138);
 const tex=new T.DataTexture(field,256,256,T.RedFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const uniforms={biome:{value:map},dusk:{value:0},viewSize:{value:new T.Vector2()},sun:{value:sun},tex:{value:tex},time:{value:0}};
 const port=map?region(scene,gpu,low,uniforms,map):bay(scene,gpu,low,uniforms);
 const material=(fragmentShader,side)=>new T.ShaderMaterial({vertexShader:vertex,fragmentShader,side,uniforms});
 const sky=new T.Mesh(new T.SphereGeometry(29000,32,20),material(skyShader,T.BackSide));
 const ocean=new T.Mesh(new T.PlaneGeometry(51000,51000).rotateX(-Math.PI/2),material(seaShader,T.DoubleSide));
 scene.add(sky,ocean);
 const forest=gpu&&map!==2?forestFactory(low,map):null;
 const islands=[],clouds=[],mat=new T.MeshPhongMaterial({vertexColors:true,shininess:2,specular:0x050505});
 mat.onBeforeCompile=s=>{
  s.uniforms.roughMap={value:tex};s.uniforms.surfTime=uniforms.time;
  s.vertexShader='varying vec3 terrainWorld;varying vec3 wc;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwc=position;terrainWorld=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader='varying vec3 terrainWorld;varying vec3 wc;uniform sampler2D roughMap;uniform float surfTime;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=wc.xz+wc.y*vec2(.72,.31);
   float a=texture2D(roughMap,p*.00032).r*.47+texture2D(roughMap,p*.0016).r*.31+texture2D(roughMap,p*.005).r*.22;
   float veins=texture2D(roughMap,vec2(p.x*.00083+p.y*.0002,wc.y*.0052+a*.017)).r;
   diffuseColor.rgb*=(.22+1.56*a)*(.66+.67*veins);
   float wavelets=sin(.23*wc.x+.13*wc.z+a*5.+surfTime)+cos(-.2*wc.z+veins*3.-surfTime*.72);
   float caustic=pow(max(0.,1.-abs(wavelets)),4.)*(1.-smoothstep(.3,9.,abs(wc.y)));
   diffuseColor.rgb+=vec3(.28,.55,.54)*caustic;
   float surf=smoothstep(-2.,0.,wc.y)*(1.-smoothstep(0.,14.,wc.y))*(.7+.3*sin(surfTime*1.8+wc.x*.06+wc.z*.08));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.95,1.),surf);
   diffuseColor.rgb=mix(vec3(.34,.56,.55),diffuseColor.rgb,smoothstep(-1.,5.,wc.y));`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 micro=vec3(dFdx(a),dFdy(a),0.);
   normal=normalize(normal+micro*.46);`)
   .replace('#include <opaque_fragment>',`
   // Integrate a low, exponentially stratified travelling mist along the sightline.
   vec3 segment=terrainWorld-cameraPosition;
   float wet=0.;
   for(int k=0;k<5;k++){
    vec3 m=cameraPosition+segment*(float(k)+.5)*.2;
    float fog=texture2D(roughMap,(m.xz+vec2(surfTime*14.,0.))*.000012).r;
    wet+=smoothstep(.22,.85,fog)*exp(-abs(m.y-198.)*.0048);
   }
   float haze=1.-exp(-.000047*length(segment)*wet);
   outgoingLight=mix(outgoingLight,vec3(.54,.65,.75),haze*.56);
   #include <opaque_fragment>`);
 };
 function island(x,z,rx,rz,peak){
  const N=rx>1900?(low?78:126):(low?42:72),s=rand()*100;
  const g=new T.PlaneGeometry(rx*2,rz*2,N,N).rotateX(-Math.PI/2),vert=g.attributes.position;
  for(let i=0;i<vert.count;i++){
   const X=x+vert.getX(i),Z=z+vert.getZ(i);
   const q=clamp(Math.max((Math.abs(X-(map===3?Math.sin(Z*.0025)*125:0))-(map===3?369+noise(Z*.002,3)*131:map?540:1260))/(map===3?715:940),(Math.abs(Z+1370)-7250)/1250));
   const h=terrain(vert.getX(i)/rx,vert.getZ(i)/rz,peak*(map===2?.074:map===3?.74:map===1?.63:1),s);
   vert.setY(i,Math.min(h,-16+q*q*3900));
  }
  g.computeVertexNormals();
  const colors=[],c=new T.Color(),stone=new T.Color(0x918779),pine=new T.Color(0x294c43),sand=new T.Color(0xb9ad8d),snow=new T.Color(0xe1e7e9);
  if(map===3){pine.set(0x357c3e);stone.set(0x527143);snow.set(0x748856)}
  if(map===1){pine.set(0x185975);stone.set(0x674889);snow.set(0xbf89df)}
  for(let i=0;i<vert.count;i++){
   const y=vert.getY(i),ny=g.attributes.normal.getY(i),patch=noise(vert.getX(i)*.008,vert.getZ(i)*.008);
   c.set(0x424959).lerp(stone,patch);
   c.lerp(pine,clamp((ny-.64)*4)*clamp((1200-y)/440));
   c.lerp(sand,clamp((38-y)/34));
   c.lerp(snow,clamp((y-1070+patch*250)/240)*clamp((ny-.49)*3.2));
   // Bake relief shadows from the low sun into the rock colors.
   let shadow=0;
   for(let step=2;step<=22;step+=2){
    let dx=Math.round(step*.53*rz/rx);
    if(i%(N+1)+dx>N||i<step*(N+1))break;
    shadow=Math.max(shadow,(vert.getY(i-step*(N+1)+dx)-y)*N/(step*2*rz)-.32);
   }
   // Ambient occlusion from the adjacent slopes and a soft directional horizon.
   let basin=0;
   for(const offset of [-1,1,N+1,-N-1]){
    if(i+offset>=0&&i+offset<vert.count)basin+=Math.max(0,vert.getY(i+offset)-y);
   }
   c.multiplyScalar((1-.36*clamp(basin*N/(rx+rz)*.24))*(1-.49*clamp(shadow*1.58)));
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
  const land={m,rx,rz,N,vert,detail,coarse:g.index};
  land.grove=forest?forest(land):null;islands.push(land);
 }
 if(map===3)for(let j=0;j<6;j++){
  island(-1440,-1220*j,1620,1570,1530);island(1420,-1220*j-600,1680,1490,1110);
 }
 island(-3250,-3900,2550,3600,2020);island(3650,-5700,2930,4300,2550);
 island(2660,-2130,1495,1620,1100);island(-600,-8500,1760,2440,1350);
 island(-3900,2100,2900,1900,930);island(4600,1500,2020,2350,990);
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
  if((Math.abs(i)<=1&&j>=-2&&j<=0)||rand()<.14)continue;
  island(i*4800+rand()*1600-800,j*4900+rand()*1400-700,1200+rand()*2450,1300+rand()*2500,500+rand()*1970);
 }
 const skyPass=gpu?atmosphere(scene,low,sun,islands,uniforms.dusk):null;
 const weather=gpu?(renderer,c,t)=>{
  renderer.getDrawingBufferSize(uniforms.viewSize.value);
  port.reflect(renderer,c);
  skyPass(renderer,c,t);
 }:null;
 const fluff=cloudTexture();
 for(let i=0;i<(gpu?(low?24:42):60);i++){
  const m=new T.Sprite(new T.SpriteMaterial({map:fluff,opacity:.64,transparent:true,depthWrite:false}));
  const w=850+rand()*3450;
  m.userData.drift=rand()*5+3;
  m.scale.set(w,w*(.12+rand()*.17),1);
  m.position.set((rand()-.5)*span,gpu?(map===3?142:400)+rand()*420:rand()<.45?440+rand()*600:2060+rand()*750,(rand()-.5)*span);
  clouds.push(m);scene.add(m);
 }
 function wrap(m,p){
  m.position.x-=span*Math.round((m.position.x-p.x)/span);
  m.position.z-=span*Math.round((m.position.z-p.z)/span);
 }
 const lightSky=new T.Color([0xba91b2,0x8c87ef,0x9edbe9,0xa7d9c9][map]),nightSky=new T.Color(0x524683);
 return {weather, strike:port.strike,
  update(p,t){
   port.update(p,t);
   const dusk=uniforms.dusk.value=(map>1?.17:1)*(.5-.5*Math.cos(.036*t+.62));
   scene.fog.color.copy(lightSky).lerp(nightSky,dusk);
   sun.set(.44+.145*Math.sin(t*.015),map>1?.54-.16*dusk:.238-.186*dusk,-.93).normalize();
   key.position.copy(sun);key.intensity=2.44-1.53*dusk;
   sky.position.copy(p);ocean.position.set(p.x,0,p.z);uniforms.time.value=t;
   for(const {m,detail,coarse,grove} of islands){
    wrap(m,p);const dist=m.position.distanceToSquared(p);
    if(grove)grove.visible=dist<(low?2.5e7:4.6e7);
    m.visible=dist<2.45e8;m.geometry.setIndex(dist>5.8e7?coarse:detail);
   }
   for(const m of clouds){m.position.x+=m.userData.drift*(t-(m.userData.last??t));m.userData.last=t;wrap(m,p);m.visible=m.position.distanceToSquared(p)<1.7e8}
  },
  ground(p,landOnly=false){
   let h=landOnly?0:port.height(p);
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
