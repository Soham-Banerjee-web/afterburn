import * as T from './three.lib.js';
const V=T.Vector3;
const textures=new Map();
export function surface(name){
 if(textures.has(name))return textures.get(name);
 const canvas=document.createElement('canvas');
 const size=name==='basalt'?1254:640;
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');
 if(name==='basalt'){ctx.fillStyle='#898989';ctx.fillRect(0,0,size,size)}
 const tex=new T.CanvasTexture(canvas);
 if(typeof Image!=='undefined'){
  const img=new Image();
  img.onload=()=>{ctx.drawImage(img,0,0,size,size);tex.needsUpdate=true};
  img.src=new URL('./art/'+name+'.webp',import.meta.url).href;
 }
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.anisotropy=4;
 textures.set(name,tex);return tex;
}
if(typeof Image!=='undefined'){surface('basalt');surface('canopy')}
// Triplanar cliff sampling avoids stretching on vertical outcrops. A second
// octave breaks repetition. Approximate bump gradients feed the lighting normal.
export const stoneGL=`
uniform sampler2D stone;
vec3 cliff(vec3 w,vec3 n){
 vec3 a=pow(abs(n),vec3(4.));a/=max(.0001,a.x+a.y+a.z);
 vec3 uv=w*vec3(.0043,.0048,.0043);
 vec3 rgb=texture2D(stone,uv.zy).rgb*a.x+texture2D(stone,uv.xy).rgb*a.z+texture2D(stone,uv.xz).rgb*a.y;
 vec2 detail=vec2(uv.x+.64*uv.z,uv.y+.39*uv.z)*3.9;
 return rgb*.72+.28*texture2D(stone,detail).rgb;
}`;
export function rockMaterial(tex){
 const m=new T.MeshPhongMaterial({vertexColors:true,shininess:3,specular:0x101720,side:T.DoubleSide});
 m.onBeforeCompile=s=>{
  s.uniforms.stone={value:surface('basalt')};s.uniforms.grain={value:tex};
  s.vertexShader='varying vec3 wc,wn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwc=position;wn=normal;');
  s.fragmentShader='varying vec3 wc,wn;uniform sampler2D grain;'+stoneGL+'\n'+s.fragmentShader
  .replace('#include <color_fragment>',`#include <color_fragment>
   vec3 sampleRock=cliff(wc,wn);
   float moss=texture2D(grain,wc.xz*.00014+wc.y*.00004).r;
   float crevice=smoothstep(.02,.54,sampleRock.g);
   diffuseColor.rgb*=clamp(sampleRock*3.45,.23,2.18)*(.55+crevice*.59);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.041,.11,.024)*(.3+crevice*1.16),smoothstep(.67,.88,moss)*.75);
  `)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    normal=normalize(normal+vec3(dFdx(sampleRock.g),dFdy(sampleRock.g),0.)*1.33);`);
 };
 return m;
}
// One cutout per clump. Keep its base fixed and turn the canopy towards the
// camera, even on a near-vertical pass. Thin leaves transmit warm backlight.
export function trees(uniforms,number){
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{
  leaf:{value:surface('canopy')},sun:uniforms.sun,time:uniforms.time,dusk:uniforms.dusk,zone:uniforms.biome},
  vertexShader:`
  varying vec2 st;varying float seed,haze,back;
  uniform vec3 sun;uniform float time;
  void main(){
   vec3 p=(modelMatrix*instanceMatrix[3]).xyz;
   vec3 ray=normalize(cameraPosition-p);
   vec3 across=normalize(cross(vec3(0.,1.,0.),ray)+vec3(.0001,0.,0.));
   float height=length(instanceMatrix[1].xyz);
   seed=fract(sin(dot(instanceMatrix[3].xz,vec2(.54,.31)))*948.4);
   vec3 upright=normalize(mix(vec3(0.,1.,0.),cross(ray,across),smoothstep(.21,.93,abs(ray.y))));
   vec3 offset=across*(position.x*length(instanceMatrix[0].xyz)*(1.01+.83*seed)+.012*height*sin(seed*18.+time)*uv.y);
   offset+=upright*(uv.y-.13)*height;
   haze=distance(cameraPosition,p);
   st=vec2(seed>.5?uv.x:1.-uv.x,uv.y);
   back=pow(max(0.,dot(-ray,sun)),4.);
   gl_Position=projectionMatrix*viewMatrix*vec4(p+offset,1.);
  }`,
  fragmentShader:`
  uniform sampler2D leaf;uniform float dusk,zone;
  varying vec2 st;varying float seed,haze,back;
  void main(){
   vec4 t=texture2D(leaf,st);
   if(t.a<.39)discard;
   vec3 dye=mix(vec3(.35,.58,.69),vec3(1.01,.95,.81),seed);
   if(seed>.965&&zone>2.5)dye=vec3(2.12,.35,.26);
   if(zone<.5)dye*=vec3(.53,.66,.82);
   vec3 c=t.rgb*dye*(.36+.66*st.y)*(1.-.46*dusk);
   float transmission=(1.-t.g)*smoothstep(.28,.89,st.y);
   c+=t.rgb*vec3(1.18,.97,.32)*transmission*back;
   vec3 mist=zone>1.5?vec3(.52,.69,.72):vec3(.74,.61,.65);
   gl_FragColor=vec4(mix(c,mist,1.-exp(-.00011*haze-.000000021*haze*haze)),1.);
  }`});
 const m=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,number);
 m.frustumCulled=false;return m;
}
// Irregular rings form each hanging island or tropical karst. Adjacent levels
// share a footprint, so the strata, lip, vegetation and cascade meet.
export function highlands(root,group,uniforms,gpu,low,map,floaters,shapes,rand){
 const isles=map===1;
 const count=isles?41:51;
 const {face,beam}=group,leaves=[],water=[],uv=[],indices=[],spray=[];
 const levels=isles?[[0,.03],[.085,.22],[.23,.38],[.43,.67],[.54,.65],[.6,.79],[.77,.93],[.84,.9],[.922,1],[.964,.985],[.985,.926],[1,.83],[1.018,.62],[1.027,.24],[1.03,.001]]:
 [[0,.98],[.19,.88],[.42,.798],[.6,.715],[.72,.77],[.8,.845],[.88,.95],[.93,.949],[.96,.91],[.99,.84],[1,.78],[1.038,.42],[1.054,.001]];
 for(let i=0;i<count;i++){
  const side=i%2?1:-1,near=i<20;
  let z=near?-1002-Math.floor(i/2)*881+rand()*220:rand()*17400-9800;
  let R=(isles?173:151)+rand()*(isles?240:217);
  let x=side*((near?isles?420:371:1500)+1.13*R+rand()*(near?isles?730:445:4420));
  let y=(isles?567:204)+rand()*(isles?1190:near?624:1460);
  if(i<2){x=side*(isles?920:834);R=isles?375:330;y=(isles?687:518)+i*285;z=-1410-i*622}
  const H=isles?Math.min(y-58,R*(1.11+rand()*.84)):y+18;
  if(isles)floaters.push({x,z,y,R,H});else shapes.push([x,z,.68*R,.68*R,y]);
  const n=near?(low?30:48):20,phase=rand()*6.28;
  const rim=(a,k)=>1+.072*Math.sin(5*a+phase)+.098*Math.cos(3*a-phase)+.043*Math.sin(9*a+k*.28)+.033*Math.cos(21*a+phase);
  const ring=(k,j)=>{
   const a=j*Math.PI*2/n,[f,r]=levels[k],radius=R*r*rim(a,k);
   const rise=(Math.sin(a*4+phase)*.047+Math.cos(a*9+k*.77)*.016+Math.sin(a*17+k*.45)*.008)*r;
   return new V(x+Math.cos(a)*radius,y+H*(f-1)+rise*R,z+Math.sin(a)*radius);
  };
  let prev;
  for(let k=0;k<levels.length;k++){
   const next=Array.from({length:n},(_,j)=>ring(k,j));
   if(prev)for(let j=0;j<n;j++){
    const m=(j+1)%n;
    const rock=isles?[0x836b5d,0x726254,0x968071,0x6a6057]:[0x44504b,0x48564d,0x56605a,0x596054];
    const tone=k>=levels.length-4?0:rand();
    const col=k>=levels.length-4?(isles?0x72973a:0x49642b):rock[(i+(tone<.14?1:0))%4];
    face(prev[j],next[j],next[m],prev[m],col);
   }
   prev=next;
  }
  const treesN=(near?low?45:104:23)*(isles?1:2);
  for(let j=0;j<treesN;j++){
   const a=rand()*6.28,r=Math.sqrt(rand())*R*.836;
   const X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r,Y=y+H*(isles?.013:.03)-r*.018;
   const h=(isles?12:21)+rand()**2*(isles?51:62);
   leaves.push([X,Y,Z,h]);
   if(!gpu&&j%5===0)beam([X,Y-7,Z],[X,Y+h*.83,Z],h*.52,0x426b32);
  }
  if(!near)continue;
  for(let j=0;j<(low?19:43);j++){
   const a=rand()*Math.PI*2;
   let last=ring(levels.length-6,Math.round(a*n/6.283));
   const h=R*(.05+rand()*.4);
   for(let v=1;v<=4;v++){
    const b=last.clone().add(new V(2*Math.sin(a*3+v),-h*.25,2*Math.cos(a*3-v)));
    beam(last.toArray(),b.toArray(),1.4+rand()*2.5,0x394b28);last=b;
   }
   if(!isles)leaves.push([last.x,last.y,last.z,18+rand()*24]);
  }
  if(!gpu||i%3===2)continue;
  const a=Math.round((side<0?.51:Math.PI-.43)*n/6.283)*6.283/n;
  const edge=ring(levels.length-6,Math.round(a*n/6.283));
  const D=new V(Math.cos(a),0,Math.sin(a)),F=new V(D.z,0,-D.x);
  for(let g=0;g<3;g++){
   const base=water.length/3,shift=(g-1)*R*.077,width=R*(g===1?.058:.018);
   const height=Math.max(100,edge.y-5);
   for(let j=0;j<=18;j++){
    const u=j/18;
    for(let k=0;k<=1;k++){
     const p=edge.clone().addScaledVector(D,R*(-.172+.25*(1-Math.exp(-u*24))+.19*u));
     p.addScaledVector(F,shift+(k-.5)*width*(1+u*1.26));
     p.y=y+.005*H-height*u**1.68;
     water.push(p.x,p.y,p.z);uv.push(k,u);
     if(j>0&&!k){
      const ix=base+j*2;
      indices.push(ix-2,ix-1,ix,ix,ix-1,ix+1);
     }
     if(j===18&&k===1&&g===1)spray.push(p);
    }
   }
  }
 }
 if(!gpu)return null;
 const foliage=trees(uniforms,leaves.length),matrix=new T.Matrix4();
 leaves.forEach(([x,y,z,h],i)=>foliage.setMatrixAt(i,matrix.makeScale(h,h,h).setPosition(x,y,z)));
 root.add(foliage);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(water,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
 const falls=new T.Mesh(geo,new T.ShaderMaterial({uniforms:{time:uniforms.time,tex:uniforms.tex},
  side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:`varying vec2 st;varying float range;
  void main(){st=uv;vec4 v=modelViewMatrix*vec4(position,1.);range=-v.z;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec2 st;varying float range;uniform float time;uniform sampler2D tex;
  void main(){
   float t=st.y-time*.22;
   float a=texture2D(tex,vec2(st.x*.061,t*.11)).r;
   float w=texture2D(tex,vec2(st.x*.177,t*.042)).r;
   float opacity=smoothstep(.02,.21,min(st.x,1.-st.x)+a*.16-.06);
   opacity*=.41+.32*a+.28*w;
   opacity*=1.-smoothstep(2600.,9800.,range);
   gl_FragColor=vec4(mix(vec3(.43,.68,.76),vec3(1.,.984,.95),.75*a+.38*w),opacity);
  }`}));
 falls.material.forceSinglePass=true;root.add(falls);
 return spray;
}
