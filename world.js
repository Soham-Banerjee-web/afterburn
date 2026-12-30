import {towers} from './cumulus.js';
import {surface,stoneGL,trees as clumps} from './ecology.js';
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
function forestFactory(low,map,uniforms){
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
   const count=map===3?(low?2:3):2;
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
  const grove=clumps(uniforms,trees.length/4);
  for(let j=0;j<trees.length;j+=4){
   const h=trees[j+3],width=h*(.81+random()*.56);
   matrix.makeScale(width,h,width);matrix.setPosition(trees[j],trees[j+1],trees[j+2]);
   grove.setMatrixAt(j/4,matrix);
  }
  // Cull entire off-screen forests and thin the more distant stands.
  grove.computeBoundingSphere();grove.boundingSphere.radius+=115;grove.frustumCulled=true;
  grove.userData.total=grove.count;m.add(grove);return grove;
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
 if(biome>.5)return mix(vec3(.69,.65,.74),vec3(1.,.825,.65),pow(max(0.,dot(sun,d)),4.));
 return mix(mix(vec3(.584,.644,.716),vec3(1.,.687,.491),pow(max(0.,dot(sun,d)),3.)),vec3(.17,.125,.39)+vec3(.51,.1,.23)*pow(max(0.,dot(sun,d)),4.),dusk);
}`;
const skyShader=base+`
void main(){
 vec3 d=normalize(wp-cameraPosition);
 float s=max(0.,dot(d,sun));
 float y=max(.0,d.y);
 vec3 col=mix(horizon(d), mix(vec3(.12,.24,.39),vec3(.022,.024,.108),dusk),1.-exp(-3.45*y));
 if(biome>1.5)col=mix(horizon(d),vec3(.014,.296,.67),1.-exp(-3.9*y));
 if(biome>.5&&biome<1.5){
  // A sphere beyond the flying islands. Its lit crescent rotates slowly
  // behind a separate cloud layer, with thin blue air at the limb.
  vec3 axis=normalize(vec3(-.104,-.206,-1.));
  float radius=.536;
  float along=dot(axis,d);
  float disc=length(cross(axis,d))/radius;
  float stars=fract(sin(dot(floor(d.xy*781.),vec2(32.73,17.927)))*41382.);
  col=mix(vec3(.58,.568,.65),vec3(.015,.053,.124),smoothstep(.0,.48,y));
  col+=.78*step(.9986,stars)*smoothstep(.24,.69,y);
  if(along>0.){
   if(disc<1.){
    vec3 norm=normalize(d*(along-radius*sqrt(1.-disc*disc))-axis);
    float light=max(0.,dot(norm,normalize(vec3(-.82,.56,-.19))));
    vec2 uv=vec2(atan(norm.x,norm.z),asin(clamp(norm.y,-1.,1.)))*6.2;
    uv.x+=time*.018;
    float land=n(uv)*.52+n(uv*2.45)*.26+n(uv*7.82)*.15+n(uv*18.9)*.07;
    vec2 curl=vec2(n(uv*1.57),n(uv.yx*1.81))-.5;
    vec2 wind=uv*vec2(2.7,6.8)+curl*3.2+time*.009;
    float band=n(wind)*.47+n(wind*2.45)*.32+n(wind*5.91)*.21;
    vec3 surface=mix(vec3(.018,.157,.29),vec3(.19,.36,.31),smoothstep(.46,.51,land));
    surface=mix(surface,vec3(.98,.92,.83),smoothstep(.47,.7,band));
    float rim=pow(disc,7.);
    vec3 planet=surface*(.17+light*1.24)+vec3(.026,.052,.085);
    planet+=vec3(.15,.57,.79)*rim*(.19+light);
    planet+=vec3(1.,.69,.31)*smoothstep(.48,.59,land)*(1.-light)*pow(n(uv*55.),7.);
    col=mix(planet,vec3(.86,.666,.61),.7*exp(-y*7.));
   }
   col+=vec3(.5,.87,1.)*exp(-abs(1.-disc)*99.)*(.2+.51*max(0.,d.y-d.x));
  }
 }
 vec2 p=d.xz*2.2/(y+.045)+time*.007;
 float cloud=n(p)*.5+n(p*2.5)*.25+n(p*6.)*.13+n(p*13.)*.075+n(p*30.)*.045;
 float light=smoothstep(.51,.74,cloud);
 col=mix(col,mix(vec3(.99,.975,.91),vec3(.59,.68,.78),light)*mix(vec3(1.,.73,.8),vec3(.52,.35,.61),dusk)+vec3(.28,.09,.01)*s*s,smoothstep(.48,.7,cloud)*smoothstep(.015,.17,y)*(biome>.5&&biome<1.5?.045:.17));
 col+=vec3(.29,.16,.063)*pow(s,21.)+vec3(.59,.39,.23)*pow(s,410.)+vec3(1.)*smoothstep(.99967,.99986,s);
 gl_FragColor=vec4(col,1.);
}`;
// Concentrate vertices under the aircraft for crest parallax on low passes.
const waterVertex=`
varying vec3 wp;
uniform float time,biome;
void main(){
 vec3 p=(modelMatrix*vec4(position,1.)).xyz;
 float a=dot(p.xz,vec2(.8,.6))*.036-time*.5943;
 float b=dot(p.xz,vec2(.94,-.34))*.078-time*.8748;
 float c=dot(p.xz,vec2(.34,.94))*.166-time*1.276;
 float m=1.-smoothstep(410.,2300.,distance(cameraPosition.xz,p.xz));
 float s=(biome>1.5&&biome<2.5?1.:.24)*m;
 p.y+=s*(.92*sin(a)+.54*sin(b)+.24*sin(c));
 p.xz+=s*(vec2(.64,.48)*cos(a)+vec2(.36,-.12)*cos(b));
 wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const seaShader=base+`
uniform sampler2D harbor;
uniform vec3 contact;uniform vec2 travel;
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
 vec2 sea=p+23.*(vec2(n(eddy),n(eddy.yx+7.2))-.5)+9.*(vec2(n(eddy*3.4),n(eddy.yx*3.4-3.2))-.5);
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
 vec2 bend=slope*vec2(.042,.124);
 float lace=n((p+time*vec2(2.4,1.7))*.067)+n((p.yx-time*vec2(1.7,2.1))*.062);
 float caustics=pow(1.-min(1.,abs(lace-.98)*3.2),5.);
 col+=vec3(.073,.233,.202)*caustics*smoothstep(.4,.91,coverage)*(1.-smoothstep(130.,1400.,dist));
 vec3 reflected=texture2D(harbor,clamp(uv+bend,.001,.999)).rgb;
 col*=mix(vec3(.75,.84,.91),vec3(.28,.3,.68),dusk);
 if(biome>1.5)col=mix(col,biome>2.5?vec3(.047,.49,.39):vec3(.016,.32,.52),.29);
 if(biome>.5&&biome<1.5)col+=vec3(.097,.073,.12);
 float mask=smoothstep(.008,.045,dot(reflected,vec3(1.)));
 col=mix(col,reflected*vec3(.91,.87,.99),mask*(.45+.3*fresnel)*(1.-smoothstep(800.,6150.,dist)));
 // Refract the shallow shelf texture under the travelling capillary waves.
 if(biome>1.5){
  vec2 bed=p+slope*7.+drift*.09;
  float shoal=n(bed*.0034)*.59+n(bed*.008)*.26+n(bed*.034)*.15;
  float reef=smoothstep(.33,.74,shoal);
  float stones=smoothstep(.56,.76,n(bed*.095)*.73+n(bed*.238)*.27);
  vec3 floorColor=mix(vec3(.005,.245,.41),vec3(.02,.753,.696),reef);
  if(biome>2.5)floorColor*=vec3(.68,.85,.76);
  float web=pow(max(0.,1.-abs(lace-1.)*4.),3.);
  floorColor*=1.-.38*stones;
  floorColor+=vec3(.28,.345,.22)*web*reef;
  col=mix(col,floorColor,(.24+.39*reef)*(1.-.9*mask)*(1.-fresnel)*(1.-smoothstep(550.,3400.,dist)));
  float breaker=smoothstep(.81,1.62,wave+.78*(n(p*.27+time*.52)-.48));
  float fleck=smoothstep(.42,.73,n(p*.55-drift)+.19*(n(p*1.36)-.5));
  col=mix(col,vec3(.86,.98,.975),breaker*(.18+.81*fleck)*(1.-smoothstep(180.,1450.,dist)));
 }
 // Moving white water starts at the bow and opens into two trailing arms.
 if(biome>1.5&&biome<2.5&&dist<3500.){
  vec2 site=mod(p+18000.,36000.)-18000.;
  vec2 q=site-(site.y>500.?vec2(-531.,2235.):site.y< -3020.?vec2(425.,-4350.):vec2(-360.,-1690.));
  if(abs(q.x)<315.&&q.y> -202.&&q.y<1050.){
   float a=q.y+190.;
   vec2 along=q*vec2(.19,.077)-vec2(.48,2.48)*time;
   float froth=.53*n(along)+.28*n(along*2.13)+.19*n(q*.79-time*.83);
   float run=abs(q.x)+8.5*(froth-.5);
   float hull=clamp(a*.326,0.,22.4);
   float shoulder=abs(run-hull-2.7);
   float wash=1.-smoothstep(.6,4.+13.*froth,shoulder);
   wash*=1.-smoothstep(372.,451.,a);
   float arm=abs(run-1.4-.235*a);
   float wake=(1.-smoothstep(2.,8.+.05*a,arm))*(1.-smoothstep(51.,950.,a));
   float washout=(1.-smoothstep(19.,47.+.053*a,run))*smoothstep(360.,410.,a)*(1.-smoothstep(409.,1170.,a));
   float churn=clamp(wash*(.26+froth)+wake*.72+washout*.76,0.,1.)*smoothstep(-8.,4.,a);
   col=mix(col,vec3(.84,.97,1.),churn*(.14+.8*smoothstep(.25,.75,froth)));
  }
  // Small collars of aerated water around the three pontoons.
  float j=floor((900.-site.y)/589.+.5);
  if(j>=0.&&j<17.){
   vec2 r=vec2(abs(site.x)-570.-mod(j,3.)*374.,site.y-900.+589.*j);
   float rim=min(length(r),min(length(r-vec2(78.,-28.)),length(r-vec2(17.,-81.))));
   float bubbles=n(p*.54+drift);
   col=mix(col,vec3(.78,.98,1.),(1.-smoothstep(.1,3.8,abs(rim-13.+wave)))*.75*bubbles);
  }
 }
 float age=time-contact.y;
 if(age>=0.&&age<4.){
  vec2 q=p-contact.xz-travel*age*6.;
  vec2 radial=vec2(dot(q,travel),dot(q,vec2(travel.y,-travel.x)));
  vec2 breaks=q*.42+time*vec2(.85,.24);
  float surfNoise=n(breaks)*.53+n(breaks*3.1)*.29+n(breaks*8.3)*.18;
  float edge=length(radial*vec2(.76,1.))+(surfNoise-.5)*3.7+(n(q*.17)-.5)*2.3;
  float radius=3.+age*14.;
  float front=1.-smoothstep(.01,1.5+age,abs(edge-radius));
  float rings=pow(.5+.5*cos(edge*1.47-time*9.),4.);
  float bubbles=smoothstep(.24,.84,surfNoise);
  float froth=1.-smoothstep(radius*.46,radius+4.,edge);
  col=mix(col,vec3(.88,.97,1.),clamp(front*(.15+bubbles*.63)+froth*(.11+bubbles*.81)+rings*.21*froth,0.,1.)*(1.-smoothstep(.35,4.,age)));
 }
 // Scattering in low sea fog. Integrate from the water back towards the eye.
 if(biome>.5&&biome<1.5){
  vec3 path=view*min(1.,275./max(1.,cameraPosition.y));
  float len=length(path);
  for(int j=0;j<6;j++){
   vec3 pt=wp-path*(float(j)+.5)/6.;
   vec2 u=(pt.xz+vec2(time*9.,time*2.))*.0028;
   float f=.61*n(u)+.27*n(u*3.7+pt.y*.007)+.12*n(u*11.+time*.048);
   float a=smoothstep(.37,.69,f)*exp(-abs(pt.y-115.)*.009);
   vec3 fog=mix(vec3(.63,.52,.65),vec3(1.,.843,.747),smoothstep(20.,200.,pt.y)+.13*f);
   col=mix(col,fog,1.-exp(-.00086*len*a));
  }
 }
 if(biome>2.5)col+=vec3(.018,.108,.086)*(.23+coverage*.96);
 gl_FragColor=vec4(mix(col,horizon(d),smoothstep(850.,11700.,dist)),1.);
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
 if(gpu){
  // A moving high-resolution shadow frustum follows the jet. Mountain-scale
  // shadows use the baked horizon field so the cockpit keeps sub-metre detail.
  key.castShadow=true;key.shadow.mapSize.setScalar(low?512:1024);
  Object.assign(key.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:85});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00026;key.shadow.normalBias=.028;key.shadow.radius=2;
  scene.add(key.target);
 }
 scene.add(key,new T.HemisphereLight(0xe5f3ff,0x6689ae,1.78));
 scene.fog=new T.FogExp2(0xb997be,.000138);
 const tex=new T.DataTexture(field,256,256,T.RedFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const uniforms={contact:{value:new V(0,-9,0)},travel:{value:new T.Vector2()},biome:{value:map},dusk:{value:0},viewSize:{value:new T.Vector2()},sun:{value:sun},tex:{value:tex},time:{value:0}};
 const port=map?region(scene,gpu,low,uniforms,map):bay(scene,gpu,low,uniforms);
 const material=(fragmentShader,side)=>new T.ShaderMaterial({vertexShader:vertex,fragmentShader,side,uniforms});
 const sky=new T.Mesh(new T.SphereGeometry(29000,32,20),material(skyShader,T.BackSide));
 const tiles=gpu?(low?104:172):1;
 const surfaceMesh=new T.PlaneGeometry(2,2,tiles,tiles).rotateX(-Math.PI/2);
 const pos=surfaceMesh.attributes.position;
 const warp=t=>t*(228+1770*t*t+23502*t**6);
 for(let i=0;i<pos.count;i++)pos.setXYZ(i,warp(pos.getX(i)),0,warp(pos.getZ(i)));
 const ocean=new T.Mesh(surfaceMesh,new T.ShaderMaterial({uniforms,vertexShader:waterVertex,fragmentShader:seaShader,side:T.DoubleSide}));
 scene.add(sky,ocean);
 const forest=gpu&&map!==2?forestFactory(low,map,uniforms):null;
 const islands=[],clouds=[],mat=new T.MeshPhongMaterial({vertexColors:true,shininess:2,specular:0x050505});
 mat.onBeforeCompile=s=>{
  s.uniforms.stone={value:surface("basalt")};s.uniforms.roughMap={value:tex};s.uniforms.surfTime=uniforms.time;
  s.vertexShader='varying vec3 rockN;varying vec3 terrainWorld;varying vec3 wc;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwc=position;rockN=normal;terrainWorld=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader=stoneGL+'varying vec3 rockN;varying vec3 terrainWorld;varying vec3 wc;uniform sampler2D roughMap;uniform float surfTime;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=wc.xz+wc.y*vec2(.72,.31);
   float a=texture2D(roughMap,p*.00032).r*.47+texture2D(roughMap,p*.0016).r*.31+texture2D(roughMap,p*.005).r*.22;
   float veins=texture2D(roughMap,vec2(p.x*.00083+p.y*.0002,wc.y*.0052+a*.017)).r;
   vec3 rock=cliff(wc,rockN);
   float steep=1.-smoothstep(.72,.97,rockN.y);
   diffuseColor.rgb*=mix(vec3(.42+1.15*a),clamp(pow(rock*2.75,vec3(1.75)),.1,2.2),steep)*(.44+.94*veins);
   a=mix(a,rock.g,steep);
   float wavelets=sin(.23*wc.x+.13*wc.z+a*5.+surfTime)+cos(-.2*wc.z+veins*3.-surfTime*.72);
   float caustic=pow(max(0.,1.-abs(wavelets)),4.)*(1.-smoothstep(.3,9.,abs(wc.y)));
   diffuseColor.rgb+=vec3(.28,.55,.54)*caustic;
   float surf=smoothstep(-2.,0.,wc.y)*(1.-smoothstep(0.,5.+a*7.,wc.y))*(.7+.3*sin(surfTime*1.8+wc.x*.06+wc.z*.08));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.95,1.),surf);
   diffuseColor.rgb=mix(vec3(.34,.56,.55),diffuseColor.rgb,smoothstep(-1.,5.,wc.y));`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 micro=vec3(dFdx(a),dFdy(a),0.);
   normal=normalize(normal+micro*1.51);`)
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
   const h=terrain(vert.getX(i)/rx,vert.getZ(i)/rz,peak*(map===2?.37:map===3?.74:map===1?.63:1),s);
   vert.setY(i,Math.min(map===2?h-79:h,-16+q*q*3900));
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
  const m=new T.Mesh(g,mat);m.userData.land=true;m.position.set(x,0,z);scene.add(m);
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
 const reflectionLand=[];
 if(gpu&&port.mirror){
  const mirrorRock=new T.MeshBasicMaterial({vertexColors:true,color:0x95aabe,side:T.DoubleSide});
  // Only geometry above sea level belongs in the inverted scene.
  mirrorRock.onBeforeCompile=s=>{
   s.vertexShader='varying float dryHeight;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndryHeight=position.y;');
   s.fragmentShader='varying float dryHeight;\n'+s.fragmentShader.replace('#include <color_fragment>','if(dryHeight<0.)discard;\n#include <color_fragment>');
  };
  for(const {m,coarse} of islands){
   const geo=new T.BufferGeometry();geo.setAttribute('position',m.geometry.attributes.position);geo.setAttribute('color',m.geometry.attributes.color);
   geo.setIndex(coarse);
   const proxy=new T.Mesh(geo,mirrorRock);proxy.scale.y=-1;port.mirror.add(proxy);reflectionLand.push([m,proxy]);
  }
 }
 const clouds3D=gpu?towers(scene,uniforms,low,map):null;
 const skyPass=gpu?atmosphere(scene,low,sun,islands,uniforms.dusk):null;
 const weather=gpu?(renderer,c,t)=>{
  renderer.shadowMap.enabled=true;renderer.getDrawingBufferSize(uniforms.viewSize.value);
  for(const [m,proxy] of reflectionLand){
   proxy.visible=m.visible&&m.position.distanceToSquared(c.position)<8.7e7;
   proxy.position.copy(m.position);
  }
  port.reflect(renderer,c);
  skyPass(renderer,c,t);
 }:null;
 const fluff=cloudTexture();
 if(gpu&&(map===1||map===3)){
  // Shallow drifting banks follow the valley, leaving the centreline flyable.
  for(let i=0;i<(low?30:59);i++){
   const lumen=map===1;
   const m=new T.Sprite(new T.SpriteMaterial({map:fluff,transparent:true,depthWrite:false,opacity:lumen?.75:.41,color:lumen?0xffdacd:0xc4ecfe}));
   const w=520+rand()*(lumen?2060:1070);
   m.scale.set(w,w*(lumen?.29:.15),1);
   m.position.set((i%2?1:-1)*(lumen?360+rand()*1570:410+rand()*474),lumen?rand()*268:59+rand()*449,350-rand()*8400);
   m.userData.drift=rand()*12+2;
   clouds.push(m);scene.add(m);
  }
 }
 for(const pos of port.spray||[]){
  for(let i=0;i<(low?2:5);i++){
   const sprite=new T.Sprite(new T.SpriteMaterial({map:fluff,transparent:true,opacity:.78,depthWrite:false,color:0xc7e4f1}));
   sprite.scale.set(158+rand()*152,82+rand()*104,1);sprite.position.copy(pos);
   sprite.position.x+=rand()*79-40;sprite.position.y+=i*17;
   sprite.userData.base=sprite.position.clone();sprite.userData.phase=rand()*6.28;
   clouds.push(sprite);scene.add(sprite);
  }
 }
 for(let i=0;i<(gpu?(low?24:42):60);i++){
  const m=new T.Sprite(new T.SpriteMaterial({map:fluff,opacity:.64,transparent:true,depthWrite:false}));
  const w=850+rand()*3450;
  m.userData.drift=rand()*5+3;
  m.scale.set(w,w*(.12+rand()*.17),1);
  m.position.set((rand()-.5)*span,gpu?(map===3?171:map===1?45:368)+rand()*420:rand()<.45?440+rand()*600:2060+rand()*750,(rand()-.5)*span);
  clouds.push(m);scene.add(m);
 }
 function wrap(m,p){
  m.position.x-=span*Math.round((m.position.x-p.x)/span);
  m.position.z-=span*Math.round((m.position.z-p.z)/span);
 }
 const lightSky=new T.Color([0x9dabb5,0xecbead,0x9eb1c0,0x8fb6c2][map]),nightSky=new T.Color(0x524683);
 return {weather, strike:port.strike,
  splash(p,t,f){
   if(!p){uniforms.contact.value.y=-9;return}
   uniforms.contact.value.set(p.x,t,p.z);
   uniforms.travel.value.set(f.x,f.z).normalize();
  },
  update(p,t){
   port.update(p,t);clouds3D?.(p,t);
   const dusk=uniforms.dusk.value=(map>1?.17:map===1?.43:1)*(.5-.5*Math.cos(.036*t+.62));
   scene.fog.color.copy(lightSky).lerp(nightSky,dusk);
   sun.set(.44+.145*Math.sin(t*.015),map>1?.46-.16*dusk:.289-.193*dusk,-.93).normalize();
   key.target.position.copy(p);key.position.copy(p).addScaledVector(sun, 40);key.intensity=2.44-1.53*dusk;
   sky.position.copy(p);ocean.position.set(p.x,0,p.z);uniforms.time.value=t;
   for(const {m,detail,coarse,grove,rx,rz} of islands){
    wrap(m,p);const dist=m.position.distanceToSquared(p);
    if(grove){
     grove.visible=dist<(low?2.5e7:4.6e7);
     const range=Math.sqrt(dist)-Math.max(rx,rz)*.72;
     grove.count=Math.floor(grove.userData.total*(1-.79*clamp((range-1250)/(low?1900:3200))));
    }
    m.visible=dist<2.45e8;m.geometry.setIndex(dist>5.8e7?coarse:detail);
   }
   for(const m of clouds){
    if(m.userData.base){
     const phase=m.userData.phase+t*.87;
     m.position.copy(m.userData.base);
     m.position.x+=Math.sin(phase)*19;m.position.y+=9*Math.cos(phase*1.5);
     m.material.opacity=.63+.18*Math.sin(phase*1.3);
    }
    m.position.x+=(m.userData.drift||0)*(t-(m.userData.last??t));m.userData.last=t;wrap(m,p);m.visible=m.position.distanceToSquared(p)<1.7e8}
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
