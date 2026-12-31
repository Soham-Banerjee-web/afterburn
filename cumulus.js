import * as T from './three.lib.js';
// A hierarchy of overlapping ellipsoids defines each cloud's condensate.
// Bake density and optical depth towards the sun into a shared 3D field.
let volume;
function cumulus(){
 if(volume)return volume;
 const n=104,slab=n*n,field=new Uint8Array(n**3*4);
 let seed=941;
 const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 const noise=Uint8Array.from({length:32**3},()=>rnd()*255);
 function bump(x,y,z){
  const i=x|0,j=y|0,k=z|0; x-=i;y-=j;z-=k;
  let v=0;
  for(let a=0;a<2;a++)for(let b=0;b<2;b++){
   const base=((k+a&31)<<10)+((j+b&31)<<5);
   v+=((1-x)*noise[base+(i&31)]+x*noise[base+(i+1&31)])*(b?y:1-y)*(a?z:1-z);
  }
  return v/255-.5;
 }
 function lobes(cx,cy,cz,r,s,depth){
  const height=r*s;
  for(let z=Math.max(1,Math.floor(cz-r));z<=cz+r&&z<n-1;z++)
  for(let y=Math.max(1,Math.floor(cy-height));y<=cy+height&&y<n-1;y++)
  for(let x=Math.max(1,Math.floor(cx-r));x<=cx+r&&x<n-1;x++){
   const d=1-((z-cz)**2+(x-cx)**2)/(r*r)-(y-cy)**2/(height*height);
   if(d<=0)continue;
   const q=4*(x+y*n+z*slab);
   field[q]=Math.max(field[q],Math.min(255,d*475));
  }
  if(!depth)return;
  for(let i=0;i<(depth===3?13:7);i++){
   const a=rnd()*6.283,b=rnd()*1.63-.58;
   lobes(cx+Math.cos(a)*Math.cos(b)*r*.95,cy+Math.sin(b)*height,cz+Math.sin(a)*Math.cos(b)*r*.95,r*(.23+rnd()*.29),.78+rnd()*.34,depth-1);
  }
 }
 lobes(51,27,51,26,.58,3);lobes(44,48,55,20,.94,3);lobes(55,70,51,16,1.06,3);
 lobes(71,31,45,15,1,3);lobes(33,33,41,14,1,3);lobes(58,46,39,14,.87,3);
 const optical=new Float32Array(n**3);
 for(let z=1;z<n-1;z++)for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
  const i=x+n*y+slab*z,k=i*4;
  let density=field[k]/255;
  if(density){
   density=Math.min(1,Math.max(0,density*1.29-.28+.67*bump(x*.23,y*.26,z*.25)+.39*bump(x*.7,y*.7,z*.7)+.24*bump(x,y,z)));
   density*=Math.min(1,x/6,y/8,z/6,(n-x)/6,(n-y)/7,(n-z)/6);
  }
  const j=i-slab;
  const path=(optical[j]+optical[j+1])*.36+(optical[j+n]+optical[j+n+1])*.14;
  optical[i]=density+path;
  field[k]=255*density;field[k+1]=255*Math.exp(-path*.112);
  field[k+2]=255*Math.exp(-path*.037);field[k+3]=255;
 }
 volume=new T.Data3DTexture(field,n,n,n);
 volume.minFilter=volume.magFilter=T.LinearFilter;volume.needsUpdate=true;
 return volume;
}
const vertex=`
varying vec3 local;
varying vec3 eye;
void main(){
 local=position;
 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment=`
varying vec3 local,eye;
uniform highp sampler3D weather;
uniform float dusk,time,biome;
uniform vec3 sun;
uniform mat4 modelMatrix,projectionMatrix;
void main(){
 vec3 d=normalize(local-eye);
 vec3 a=(-.5-eye)/(d+1.e-7),b=(.5-eye)/(d+1.e-7);
 vec3 nearT=min(a,b);
 float start=max(0.,max(nearT.x,max(nearT.y,nearT.z)));
 float stepSize=(distance(eye,local)-start)/float(SAMPLES);
 if(stepSize<.000001)discard;
 vec3 ray=(modelMatrix*vec4(d,0.)).xyz;
 float sunward=pow(max(0.,dot(normalize(ray),sun)),6.);
 float warm=biome<1.5?1.:.46;
 vec3 shadow=mix(vec3(.34,.49,.683),vec3(.09,.14,.30),dusk);
 vec3 lit=mix(vec3(1.,.99,.95),vec3(1.,.76,.50),warm*.83+dusk*.17);
 vec3 sum=vec3(0.);
 float transmit=1.,first=0.;
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
 vec2 phase=vec2(modelMatrix[0][0],modelMatrix[2][2])*.025;
 float t=start+stepSize*(.36+.28*jitter);
 for(int i=0;i<SAMPLES;i++){
  vec3 p=eye+t*d+vec3(.5);
  float edgeFade=smoothstep(0.,.17,min(p.x,1.-p.x))*smoothstep(0.,.14,min(p.z,1.-p.z));
  p.xz+=edgeFade*(.043*sin(vec2(8.,11.)*p.y+phase)+.016*sin(vec2(17.,26.)*p.y+time*vec2(.11,.052)+phase.yx));
  p.y+=.034*sin(p.x*14.+phase.x)*sin(phase.y+p.z*8.);
  vec3 mass=textureLod(weather,p,0.).rgb;
  if(mass.r>.015){
   if(first==0.)first=t;
   float alpha=1.-exp(-mass.r*stepSize*21.);
   vec3 fill=shadow*(.66+.40*p.y)+vec3(.28,.259,.22)*mass.b;
   vec3 light=mix(fill,lit,clamp(mass.g*1.07,0.,1.));
   light+=lit*(.21+sunward*.31)*mass.g*(1.-mass.r*.58);
   sum+=light*alpha*transmit;
   transmit*=1.-alpha;
   if(transmit<.012)break;
  }
  t+=stepSize;
 }
 if(first==0.)discard;
 float range=first*length(ray);
 vec3 haze=mix(vec3(.74,.826,.94),vec3(.93,.72,.679),warm);
 float opacity=(1.-transmit)*(1.-smoothstep(10400.,16300.,range));
 vec4 view=projectionMatrix*viewMatrix*vec4(cameraPosition+ray*first,1.);
 gl_FragDepth=clamp(.5+.5*view.z/view.w,0.,1.);
 #ifdef OCCLUSION
 gl_FragColor=vec4(vec3(1.),opacity);
 #else
 gl_FragColor=vec4(mix(sum/max(.001,1.-transmit),haze,.43*smoothstep(1700.,13800.,range)),opacity);
 #endif
}`;
export function towers(scene,uniforms,low,map){
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.BackSide,depthWrite:false,transparent:true,
  uniforms:{...uniforms,weather:{value:cumulus()}},defines:{SAMPLES:low?26:39}});
 const box=new T.BoxGeometry(1,1,1),list=[];
 // Prevailing winds carry the towers past the mountain passes.
 const sites=[[-3060,-6800,4600,3850],[2860,-5400,3520,3800],[1190,-9010,4100,1370],
  [-1580,-3340,1730,1260],[1710,-2630,1930,850],[4800,700,3900,2360],[-5070,1070,4400,3150],
  [-1230,6200,4100,3890],[3150,4400,3440,1620],[-4890,-11800,5100,3380]];
 for(let j=0;j<sites.length;j++){
  const [x,z,w,h]=sites[j],m=new T.Mesh(box,mat);
  m.scale.set(w,h,w*(.74+.21*Math.sin(4*j)));
  m.rotation.y=.62*Math.sin(j*2.71);
  const y=(map===0?730:map===2?175:400)+h*.45+(j===3||j===4?580:0);
  m.position.set(x,y,z);m.renderOrder=-70;m.userData.cloudTower=true;
  scene.add(m);list.push({m,x,z,wind:7+2*(j%5)});
 }
 return (p,t)=>{
  for(const {m,x,z,wind} of list){
   const center=x+wind*t;
   m.position.x=center+21000*Math.round((p.x-center)/21000);
   m.position.z=z+21000*Math.round((p.z-z)/21000);
   m.visible=m.position.distanceToSquared(p)<1.96e8;
  }
 };
}
