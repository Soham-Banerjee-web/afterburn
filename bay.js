import {district} from './district.js';
import * as T from './three.lib.js';

// Facade trim, floor lighting and emissive billboards share one batch per district.
const vertex=`
attribute vec3 tint,detail;
varying vec3 pos,world,norm,base;
flat out vec3 info;
varying vec2 st;
void main(){
 pos=position;
 world=(modelMatrix*vec4(position,1.)).xyz;
 norm=normal;st=uv;base=tint;info=detail;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const fragment=`
uniform sampler2D ads;
uniform float time,dusk;
uniform vec3 sun;
varying vec3 pos,world,norm,base;
flat in vec3 info;
varying vec2 st;
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
// Ray from the window through a local room. Only the closest opaque surface
// contributes. The exterior pane is composited over it using Fresnel reflection.
void furnishing(vec3 o,vec3 invRay,vec3 mid,vec3 size,vec3 albedo,inout vec4 hit){
 vec3 t=(mid-o)*invRay,span=size*abs(invRay);
 vec3 nearT=t-span,farT=t+span;
 float entry=max(nearT.x,max(nearT.y,nearT.z));
 if(entry>0.&&entry<hit.w&&entry<min(farT.x,min(farT.y,farT.z))){
  vec3 face=step(vec3(entry),nearT);
  hit=vec4(albedo*dot(face,vec3(.76,1.15,.92)),entry);
 }
}
vec3 room(vec3 eye,vec3 outward,vec2 uv,float seed,float roomID,float duskLevel){
 vec3 across=normalize(vec3(outward.z,0.,-outward.x));
 vec3 ray=vec3(dot(-eye,across),-eye.y,max(.025,dot(eye,outward)));
 vec3 invRay=1./(ray+mix(vec3(-.00001),vec3(.00001),step(vec3(0.),ray)));
 vec3 extent=vec3(8.88,4.23,6.4+1.9*fract(seed*7.7));
 vec3 origin=vec3(uv,0.)*extent;
 vec3 wall=(step(vec3(0.),ray)*extent-origin)*invRay;
 float d=min(wall.x,min(wall.y,wall.z));
 vec3 p=origin+ray*d;
 float led=step(.34-.15*duskLevel,roomID);
 vec3 light=mix(vec3(1.,.645,.363),vec3(.65,.85,1.),step(.59,seed));
 vec3 wood=vec3(.55,.33,.19),ink=vec3(.06,.071,.1);
 vec3 surface=vec3(.45,.47,.49);
 if(wall.y<=d){
  if(ray.y>0.){
   vec2 tile=fract(p.xz/vec2(2.22,2.13));
   float grid=step(.023,min(tile.x,tile.y));
   float strip=step(abs(tile.x-.5),.31)*step(abs(tile.y-.5),.065);
   surface=vec3(.54+.17*grid+strip*(.25+led*1.88));
  }else{
   float rug=step(abs(p.x-4.4),2.97)*step(abs(p.z-3.3),1.76);
   surface=mix(wood*(.64+.11*fract(p.x*3.2)),vec3(.135,.22,.292),rug);
  }
 }else if(wall.z<=d){
  surface=vec3(.56,.55,.52);
  if(p.x<1.65||p.x>7.26){
   float shelf=step(.84,fract(p.y*1.61));
   surface=wood*(.38+.56*shelf+.33*hash(floor(p.xy*vec2(8.,1.61))));
  }
  if(abs(p.x-4.44)<1.66&&abs(p.y-2.28)<.97){
   surface=ink;
   if(abs(p.x-4.44)<1.54&&abs(p.y-2.28)<.85)
    surface=mix(vec3(.047,.22,.32),vec3(1.,.53,.22),smoothstep(2.,2.09,p.y+.39*sin(p.x*2.+roomID*10.)));
  }
 }else{
  surface=mix(wood,vec3(.51,.54,.58),step(.37,seed));
  surface*=.81+.19*smoothstep(.03,.07,fract(p.z*.7));
 }
 surface*=.6+.4*smoothstep(0.,.78,min(p.y+abs(ray.y)*.86,4.25-p.y+abs(ray.y)*.6));
 vec4 nearest=vec4(surface,d);
 if(seed<.19){
  // Hotel suite with a recessed headboard, linen, twin pendants and curtains.
  furnishing(origin,invRay,vec3(4.44,1.,5.94),vec3(2.84,1.,.18),wood,nearest);
  furnishing(origin,invRay,vec3(4.44,.44,4.),vec3(2.,.44,1.84),vec3(.86,.81,.72),nearest);
  furnishing(origin,invRay,vec3(4.44,.91,2.94),vec3(2.01,.07,.74),vec3(.12,.34,.39),nearest);
  for(int j=0;j<2;j++){
   float x=1.27+float(j)*6.34;
   furnishing(origin,invRay,vec3(x,3.38,4.75),vec3(.024,.88,.024),ink,nearest);
   furnishing(origin,invRay,vec3(x,2.41,4.75),vec3(.35,.26,.35),vec3(1.95,1.46,.92),nearest);
   furnishing(origin,invRay,vec3(3.43+float(j)*2.,1.02,5.1),vec3(.82,.18,.44),vec3(.98),nearest);
   furnishing(origin,invRay,vec3(.38+float(j)*8.12,2.1,.48),vec3(.38,2.1,.1),vec3(.42,.32,.28),nearest);
  }
 }else if(seed>.8){
  // Conference suite with a suspended light and six chairs.
  furnishing(origin,invRay,vec3(4.44,3.53,3.5),vec3(2.5,.075,.29),vec3(1.56,1.83,2.),nearest);
  furnishing(origin,invRay,vec3(4.44,1.,3.5),vec3(3.1,.1,1.2),wood,nearest);
  for(int j=0;j<3;j++){
   float x=2.44+float(j)*2.;
   furnishing(origin,invRay,vec3(x,.68,2.),vec3(.54,.68,.22),ink,nearest);
   furnishing(origin,invRay,vec3(x,.88,5.),vec3(.54,.88,.22),ink,nearest);
   furnishing(origin,invRay,vec3(x,1.14,3.5),vec3(.47,.04,.32),vec3(.75,.85,.9),nearest);
  }
 }else if(seed>.46){
  // Long shared desk, pedestal, paired screens and chair backs.
  furnishing(origin,invRay,vec3(4.5,1.04,2.82),vec3(3.25,.073,.71),wood,nearest);
  furnishing(origin,invRay,vec3(4.5,.54,2.82),vec3(.43,.54,.65),ink,nearest);
  for(int i=0;i<2;i++){
   float x=2.73+float(i)*3.48;
   furnishing(origin,invRay,vec3(x,1.61,2.42),vec3(.76,.46,.085),ink,nearest);
   furnishing(origin,invRay,vec3(x,1.64,2.326),vec3(.69,.373,.019),vec3(.18,.62,1.3),nearest);
   furnishing(origin,invRay,vec3(x,1.02,3.87),vec3(.479,.73,.21),vec3(.125,.15,.18),nearest);
  }
 }else{
  // Low seating, cushions, coffee table, lamp and a tall planter.
  vec3 textile=mix(vec3(.24,.45,.55),vec3(.81,.44,.21),step(.22,seed));
  furnishing(origin,invRay,vec3(4.86,.43,4.94),vec3(2.74,.36,.84),textile,nearest);
  furnishing(origin,invRay,vec3(4.86,1.13,5.51),vec3(2.74,.61,.29),textile,nearest);
  furnishing(origin,invRay,vec3(3.28,1.08,5.),vec3(.38,.36,.24),vec3(.86,.72,.53),nearest);
  furnishing(origin,invRay,vec3(4.82,.57,2.66),vec3(1.74,.086,.58),wood,nearest);
  furnishing(origin,invRay,vec3(4.82,.26,2.66),vec3(.51,.26,.32),ink,nearest);
  furnishing(origin,invRay,vec3(7.98,1.1,3.8),vec3(.038,1.1,.038),ink,nearest);
  furnishing(origin,invRay,vec3(7.98,2.36,3.8),vec3(.43,.33,.42),vec3(1.9,1.46,.92),nearest);
  furnishing(origin,invRay,vec3(.93,.47,1.34),vec3(.32,.47,.32),wood,nearest);
  furnishing(origin,invRay,vec3(.93,1.37,1.34),vec3(.48,.54,.44),vec3(.079,.33,.17),nearest);
 }
 vec3 lighting=mix(vec3(.29,.38,.49),light*(1.26+.47*roomID),led);
 vec3 hitPos=origin+ray*nearest.w;
 float pool=exp(-.22*dot(hitPos.xz-vec2(4.44,3.4),hitPos.xz-vec2(4.44,3.4)));
 lighting*=.78+.34*pool+.12*smoothstep(.35,2.6,hitPos.y);
 return nearest.rgb*lighting*(.96-.024*nearest.w);
}
void main(){
 float d=distance(cameraPosition,world);
 vec3 eye=normalize(cameraPosition-world);
 vec3 N=normalize(norm);
 float top=max(0.,N.y);
 float key=max(0.,dot(sun,N));
 float flash=pow(max(0.,dot(reflect(-eye,N),sun)),22.);
 float id=info.x;
 vec3 color=base;
 if(id<.5){
   color=base*(.54+.34*top+.6*key)*(1.-.42*dusk)+vec3(.33,.18,.1)*flash;
 }else if(id<1.5){
   // Glass curtain wall, lit offices, metal mullions and mechanical floors.
   float face=hash(vec2(info.z,floor(N.x*8.+N.z*3.+.5)));
   vec2 cell=st/vec2(4.44,4.23);
   vec2 pane=fract(cell);
   float row=floor(cell.y);
   float fogGlass=clamp(.5-eye.y*.8,0.,1.);
   float sunlit=pow(max(0.,dot(normalize(reflect(-eye,N).xz),normalize(sun.xz))),9.);
   vec3 glass=mix(vec3(.024,.046,.077),vec3(.29,.34,.395),fogGlass)*(.64+.61*face);
   glass+=vec3(.55,.296,.13)*sunlit*(.14+.6*fogGlass)+flash*vec3(.69,.49,.34);
   glass+=vec3(.023,.025,.035)*sin(pos.y*.009+face*9.);
   glass*=.68+.32*smoothstep(0.,280.,pos.y);
   vec2 footprint=fwidth(cell);
   float fine=1.-smoothstep(.32,1.85,max(footprint.x,footprint.y));
   float frame=smoothstep(0.,.07,pane.x)*smoothstep(.13,.18,pane.y);
   float block=hash(floor(cell/vec2(4.,2.))+info.z);
   float office=hash(floor(cell)+info.z);
   float lit=step(.77-.14*dusk,office*.42+block*.58);
   float band=step(.922,fract(cell.y/14.));
   vec3 windows=mix(vec3(1.,.7,.39),mix(base,vec3(.61,.91,1.),.51),step(.81,block));
   color=glass*(1.-.46*dusk)*mix(1.,.44+.58*frame-.32*band+.12*office,fine);
   float fin=pow(abs(cos(st.x*.123)),48.);
   float vent=smoothstep(.7,.995,fract(cell.y*.054));
   float randomGlow=hash(floor(st*vec2(.083,.072))+info.z);
   float core=step(.74,randomGlow);
   color*=.82+.23*randomGlow;
   color+=windows*mix(.025+core*.184,lit*frame*(1.-band)*(.51+.36*office),fine)*(.81+.52*dusk);
   color=mix(color,vec3(.135,.159,.183)+key*.12,fin*.44+vent*.19);
   color+=vec3(.47,.292,.096)*pow(vent,6.)*mix(.09,.72,face);
   color*=.54+.46*smoothstep(18.,193.,pos.y);
   // Resolve individual rooms only while their furniture covers enough pixels.
   if(d<660.&&fine>.018&&band<.5){
    vec2 rooms=cell*vec2(.5,1.);
    vec3 outward=N*sign(dot(eye,N));
    float seed=hash(floor(rooms)+vec2(info.z,71.));
    float roomID=hash(floor(rooms)+info.z*1.68);
    vec3 inside=room(eye,outward,fract(rooms),seed,roomID,dusk);
    float facing=clamp(dot(outward,eye),0.,1.);
    float reflectance=.135+.835*pow(1.-facing,4.);
    vec3 sky=glass*1.43+vec3(.013,.048,.075);
    vec3 glazing=mix(inside*vec3(.92,.966,1.),sky,reflectance);
    float border=min(pane.x,1.-pane.x);
    float mullion=smoothstep(.013,.019,border)*smoothstep(.115,.138,pane.y)*smoothstep(.005,.023,1.-pane.y);
    vec3 steel=vec3(.045,.073,.108)+key*.093+vec3(.17)*step(.085,pane.y)*step(pane.y,.109);
    float blinds=step(.86,fract(seed*6.4))*step(1.24-.67*roomID,pane.y);
    glazing=mix(glazing,vec3(.55,.49,.39)*(.77+.17*sin(st.y*43.)),blinds*.82);
    color=mix(color,mix(steel,glazing,mullion),fine*(1.-smoothstep(235.,660.,d)));
   }
   float edge=min(st.x,info.y-st.x);
   color+=base*(.123*exp(-edge*.16)+.44*(1.-smoothstep(1.15,2.75,edge)))*step(.62,face);
   if(face>.76){
    float dist=abs(fract((st.y+info.z)/83.)-.5)*83.;
    color+=base*.63*exp(-dist*.61);
   }
 }else if(id<2.5){
   color=base*(1.25+.24*sin(3.*time+pos.y*.017));
 }else if(id<3.5){
   vec2 uv=clamp(st,0.,1.);
   uv.y+=.007*sin(time*2.+uv.x*2.);
   vec3 art=texture2D(ads,vec2((clamp(uv.x,.005,.995)+info.z)/4.,clamp(uv.y,.005,.995))).rgb;
   color=art*(1.+.17*sin(st.y*390.+time*9.))+base*.09;
 }else if(id<4.5){
   float dash=step(.53,fract((st.x+time*info.z)/56.));
   color=base*(.32+dash);
 }else{
   color=base*(.2+1.6*smoothstep(.68,.99,sin(4.*time+info.z)));
 }
 vec3 fog=mix(vec3(.55,.62,.69),vec3(.22,.24,.38),dusk);
 fog+=vec3(.32,.12,.038)*pow(max(0.,dot(-eye,sun)),6.);
 float haze=exp(-max(pos.y-45.,0.)*.0037);
 float fade=1.-exp(-(.000083+haze*.000074)*d-.000000008*d*d);
 if(id<1.5)color*=.81+.19*smoothstep(0.,135.,pos.y);
 gl_FragColor=vec4(mix(color,fog,fade),1.);
}`;

// Original illuminated poster atlas. The signs stay sharp on close passes.
function posters(){
 const c=document.createElement('canvas');c.width=1024;c.height=768;
 const g=c.getContext('2d');
 for(let i=0;i<4;i++){
  g.save();g.translate(256*i,0);g.beginPath();g.rect(0,0,256,768);g.clip();
  let ink=['#ff357d','#29f0ff','#ff9b42','#986aff'][i];
  g.fillStyle='#090c28';g.fillRect(0,0,256,768);
  g.fillStyle=ink;g.fillRect(9,0,5,768);g.fillRect(240,0,7,768);
  g.shadowColor=ink;g.shadowBlur=14;g.textAlign='center';
  g.font='bold 30px monospace';g.fillText(['VANTA','ION  07','SOLAR','APEX'][i],128,57);
  g.lineWidth=12;g.strokeStyle=ink;
  for(let k=0;k<6;k++){
   g.beginPath();g.ellipse(128,150+k*18,72-k*5,57-k*6,i*.54,0,Math.PI*2);g.stroke();
  }
  g.fillStyle='#efffff';g.font='900 102px sans-serif';
  [...['NOVA','AERO','HALO','NEON'][i]].forEach((s,k)=>g.fillText(s,128,386+k*99));
  g.shadowBlur=0;g.fillStyle=ink;
  for(let j=0;j<21;j++)g.fillRect(34+9*j,716,2+j%4,24);
  g.restore();
 }
 return new T.CanvasTexture(c);
}

const V=T.Vector3;
const cyan=0x38edff,pink=0xff3374,gold=0xffac51,blue=0x729bff,violet=0xc76dff;
const graphite=0x27334d,metal=0x50607b;
const swatches=new Map();
function rgb(col){
 if(!swatches.has(col))swatches.set(col,[(col>>16)/255,((col>>8)&255)/255,(col&255)/255]);
 return swatches.get(col);
}
export function batch(simple){
 const data={position:[],normal:[],uv:[],tint:[],detail:[],color:[]},indices=[];
 const u=new V(),v=new V();
 function face(a,b,c,d,col,kind=0,key=0){
  let offset=data.position.length/3;
  const [r,g,bl]=rgb(col),w=u.subVectors(b,a).length(),h=v.subVectors(d,a).length();
  u.cross(v).normalize();
  let shade=kind===1?.26:kind===0?.78:1;
  for(const p of [a,b,c,d]){
   data.position.push(p.x,p.y,p.z);data.normal.push(u.x,u.y,u.z);
   data.tint.push(r,g,bl);data.detail.push(kind,w,key);
   if(simple)data.color.push((r*shade)**2,(g*shade)**2,(bl*shade)**2);
  }
  if(kind===3)data.uv.push(0,0,1,0,1,1,0,1);
  else data.uv.push(0,0,w,0,w,h,0,h);
  indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
 }
 function rings(a,b,col,k=0,key=0,cap=true){
  const n=a.length;
  for(let i=0;i<n;i++)face(a[i],a[(i+1)%n],b[(i+1)%n],b[i],col,k,key);
  if(cap)for(let i=1;i<n-1;i++){
   face(b[0],b[i],b[i+1],b[i+1],k===1?metal:col,k===1?0:k,key);
  }
 }
 function block(x,y,z,w,h,l,col,k=0,key=0,taper=1,cut=0){
  const X=w/2,Z=l/2,m=Math.min(X,Z)*cut;
  const corners=cut?[[-X+m,Z],[X-m,Z],[X,Z-m],[X,-Z+m],[X-m,-Z],[-X+m,-Z],[-X,-Z+m],[-X,Z-m]]:[[-X,Z],[X,Z],[X,-Z],[-X,-Z]];
  const ring=(height,s)=>corners.map(([a,b])=>new V(x+a*s,height,z+b*s));
  const base=ring(y,1);
  rings(base,ring(y+h,taper),col,k,key);
  // Close elevated decks and projecting floors for approaches from below.
  if(y>0&&w>1&&l>1)for(let i=1;i<base.length-1;i++)
   face(base[0],base[i+1],base[i],base[i],k===1?metal:col,k===1?0:k,key);
 }
 function beam(a,b,width,col,kind=0,key=0,height=width){
  const p=new V(...a),q=new V(...b),dir=q.clone().sub(p).normalize();
  const axis=Math.abs(dir.y)>.95?new V(0,0,1):new V(0,1,0);
  const side=dir.clone().cross(axis).normalize().multiplyScalar(width/2);
  const lift=side.clone().cross(dir).normalize().multiplyScalar(height/2);
  const ring=t=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,h])=>t.clone().addScaledVector(side,s).addScaledVector(lift,h));
  const p1=ring(p),p2=ring(q);
  if(width>=1){
   face(p1[3],p1[2],p1[1],p1[0],col,kind,key);
   face(p2[0],p2[1],p2[2],p2[3],col,kind,key);
  }
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   face(p1[i],p2[i],p2[j],p1[j],col,kind,key);
  }
 }
 function bake(mat){
  const g=new T.BufferGeometry();g.setIndex(indices);
  for(const [name,a] of Object.entries(data))if(a.length)g.setAttribute(name,new T.Float32BufferAttribute(a,name==='uv'?2:3));
  g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mat);mesh.userData.bay=true;
  return mesh;
 }
 return {block,beam,face,bake};
}

export function bay(scene,gpu,low,uniforms){
 const mat=gpu?new T.ShaderMaterial({uniforms:{time:uniforms.time,dusk:uniforms.dusk,sun:uniforms.sun,ads:{value:posters()}},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide}):new T.MeshBasicMaterial({vertexColors:true});
 const city=new T.Group();scene.add(city);
 const motion=[],lots=new Map(),buildings=[];
 let state=32571;
 const rand=()=>{state=state*16807%2147483647;return state/2147483647};
 const grid=(x,z)=>Math.floor(x/180)*512+Math.floor(z/180);
 function solid(x,z,w,l,h,bottom=0){
  const box={x,z,xr:w*.5,zr:l*.5,h,bottom};
  for(let a=x-w/2;a<x+w/2+180;a+=180)for(let b=z-l/2;b<z+l/2+180;b+=180){
   const id=grid(a,b);
   if(!lots.has(id))lots.set(id,[]);
   lots.get(id).push(box);
  }
 }
 function mount(b,move){
  const m=b.bake(mat);city.add(m);if(move)motion.push({m,move});else buildings.push(m);
  return m;
 }
 const palette=[0x70c4de,0xd1a676,0xbc7f88,0x83bbd2,0xffbd69,0xa699df,0xabe4fa];
 function waterfront(side,start,rows,first,cols,scale,phase){
  const b=batch(!gpu),{block,beam,face}=b;
  const plan=district(cols,rows,start+side*7759);
  const zmid=start-(rows-1)*100,width=cols*191+55;
  const xmid=side*(first+width/2);
  solid(xmid,zmid,width,rows*200,20);
  block(xmid,-5,zmid,width,25,rows*200,graphite);
  block(xmid,19,zmid,width,2,rows*200,metal);
  for(let i=0;i<3;i++){
   const x=side*(first-1+i*14);
   beam([x,15+i*3.6,start+99],[x,15+i*3.6,start-rows*200+100],2,i===1?pink:cyan,i===0?2:4,i===1?-65:86);
  }
  if(gpu){
   const inner=first-18;
   for(let j=0;j<rows;j++){
    const z=start-200*j;
    block(side*inner,1,z,35,6,160,graphite);
    for(let k=-2;k<=2;k++){
     const f=z+29*k;
     block(side*(inner-14),1,f,8,12,7,metal);
     block(side*(inner-14),12,f,3,1.5,3,0xffbf76,2);
     if((j*7+k+4)%4===0){
      block(side*(inner-36),0,f,29,6,11,0x8d8478,0,0,.76,.81);
      block(side*(inner-29),6,f,11,4,8,0xdacbb4);
     }
    }
    if(j%3===1){
     const xx=side*(first+16);
     for(const d of [-1,1])beam([xx,29,z+d*13],[xx,95,z],3,0x674538);
     beam([xx,94,z],[xx-side*72,59,z],2.4,0xd28e44);
     beam([xx+side*28,59,z],[xx-side*83,59,z],5,0xb5824a);
     beam([xx-side*61,59,z],[xx-side*61,31,z],1.2,graphite);
    }
   }
  }
  // A stepped quay with elevated traffic strips.
  for(let j=0;j<rows;j++){
   let z=start-200*j;
   block(side*(first+24),22,z,28,7,201,graphite);
   for(let f=0;f<4;f++)block(side*(first+4),20,z-83+f*50,4,11,3,0xffda9a,2);
   for(let i=0;i<cols;i++){
    let x=side*(first+128+i*191),w=88+rand()*68,l=95+rand()*65;
    const tile=plan[j*cols+i],anchor=tile===4;
    const peak=Math.exp(-((j/rows-.48)**2)*9);
    const h=anchor?scale*1.19:scale*([.055,.24,.47,.81][tile]+rand()*[.046,.23,.26,.23][tile])*(.55+.45*peak)*(i===0?.84:1);
    let hue=palette[Math.floor(rand()*palette.length)],seed=rand()*500;
    const shape=tile===3?.1:tile===1?.44:rand(),cut=shape<.28?.68:shape<.56?.15:0;
    if(tile===1)hue=palette[(j+phase)%2?1:4];
    if(tile===3){w=111;l=119;hue=phase%2?pink:cyan}
    if(anchor){w=160;l=149;hue=phase?pink:cyan}
    const plinth=30+rand()*36;
    block(x,21,z,177,plinth,184,metal,1,seed);
    block(x,20+plinth,z,178,4,185,graphite);
    solid(x,z,177,184,plinth+24);
    let y=plinth+23;
    const tiers=anchor?4:h>380?3:h>170?2:1;
    for(let t=0;t<tiers;t++){
     const step=h/tiers,shrink=anchor?.9:shape<.45?.96:1;
     block(x,y,z,w,step,l,hue,1,seed,shrink,cut);
     solid(x,z,w,l,y+step,y);
     if(tile===1)for(const f of [.33,.67]){
      const taper=1-(1-shrink)*f;
      block(x,y+step*f,z,w*taper+7,2,l*taper+7,metal,0,0,1,cut);
     }
     y+=step;w*=shrink;l*=shrink;
     block(x,y-6,z,w+4,9,l+4,graphite,0,0,1,cut);
     if((anchor||shape<.51||t===tiers-1)&&gpu)block(x,y-6,z,w+5,2.4,l+5,hue,2,0,1,cut);
     w*=anchor?.83:.88;l*=anchor?.86:.92;
    }
    if(tile===0){
     // Recessed garden roof, planted beds and walkway lighting.
     block(x,y+3,z,w,2,l,0x36594a);
     for(const side of [-1,1]){
      block(x+side*w*.24,y+5,z,w*.32,3,l*.75,0x233d34);
      block(x+side*w*.24,y+8,z,w*.29,4,l*.71,0x547450);
      block(x+side*w*.07,y+5,z,1.3,1,l,0xffd49a,2);
     }
     continue;
    }
    block(x,y,z,w*.61,14,l*.62,graphite);
    if(gpu){
     const rw=w*.11,rl=l*.13;
     for(let idx=-1;idx<=1;idx++){
      block(x+idx*w*.205,y+13,z+rl*.21,rw,6,rl,metal);
      block(x+idx*w*.205,y+19,z+rl*.21,rw*.75,1,rl*.72,graphite);
     }
     // Rooftop antenna banks and aircraft warning lights.
     if(shape<.54||anchor){
      for(const n of [-1,1]){
       const rise=18+18*shape+7*n;
       block(x+n*w*.19,y+11,z-l*.16,1.35,rise,1.35,metal);
       block(x+n*w*.19,y+11+rise,z-l*.16,2.6,3,2.6,0xff4126,5,seed);
      }
     }
     if(h>250&&cut===0){
      for(const d of [-1,1]){
       const baseY=plinth+23;
       beam([x+d*(w+7)*.53,y,z+l*.54],[x+d*(w+14)*.58,baseY,z+l*.6],4.6,metal);
      }
     }
    }
    if(h>320){
     block(x,y,z,9,h*.102,9,metal,0,0,.36);
     block(x,y+h*.1,z,6,10,6,pink,5,seed);
    }
    if(anchor){
     const color=phase?cyan:pink;
     for(const s of [-1,1]){
      beam([x+82*s,45,z],[x+23*s,y+55,z],14,metal);
      beam([x+86*s,45,z+9],[x+24*s,y+66,z+9],5,hue,2);
      beam([x+75*s,60,z+75],[x+22*s,y+12,z+44],7,color,2);
     }
     for(let n=0;n<3;n++)block(x,y-115+n*17,z,111,6,113,hue,2,0,1,.56);
     block(x,y,z,23,125,23,metal,0,0,.12);
     block(x,y+118,z,5,48,5,color,2);
    }
    if(i===0&&h>147&&j%2===phase%2){
     const H=Math.min(204,h*.74),W=H/3;
     const ad=(phase+j/2|0)%4;
     for(let turn=0;turn<2;turn++){
      const to=(u,v)=>turn?new V(x+u*W,y-h+10+v*H,z+86):new V(x-side*87,y-h+10+v*H,z+side*u*W);
      face(to(-.5,0),to(.5,0),to(.5,1),to(-.5,1),hue,3,ad);
     }
    }
   }
  }
  mount(b);
 }
 waterfront(-1,-1120,13,385,5,945,0);
 waterfront(1,-1410,14,430,5,785,1);
 waterfront(-1,-4110,9,685,4,460,2);
 waterfront(1,-4780,10,590,5,1100,3);
 waterfront(-1,4700,12,595,4,720,1);
 waterfront(1,5300,13,810,4,560,2);

 // Navigation arches mark the approach to the two harbours.
 const arches=[[0,295,-1810,229],[0,295,-4380,266],[0,295,3920,255]];
 for(const [x,y,z,R] of arches){
  const b=batch(!gpu),{beam,block}=b,N=gpu?80:32;
  const at=(i,r,d)=>[x+r*Math.sin(i*2*Math.PI/N),y+r*Math.cos(i*2*Math.PI/N),z+d];
  for(let i=0;i<N;i++){
   beam(at(i,R,0),at(i+1,R,0),23,graphite);
   beam(at(i,R-11,12),at(i+1,R-11,12),4,cyan,2);
   beam(at(i,R-11,-12),at(i+1,R-11,-12),4,cyan,2);
   if(i%10<8)beam(at(i,R+10,12),at(i+1,R+10,12),6,i%20<10?pink:gold,2);
   if(i%5===0)beam(at(i,R-14,0),at(i,R+19,0),31,metal,0,0,9);
  }
  for(const s of [-1,1]){
   beam([s*285,0,z],[s*R*.78,y*.54,z],36,graphite);
   block(s*285,-4,z,92,36,110,metal);
   block(s*285,24,z,94,3,112,cyan,2);
   solid(s*285,z,92,110,36);
  }
  mount(b);
 }
 for(const z of [-3490,-6140,3110]){
  const b=batch(!gpu),{beam,block}=b;
  const end=z===-3490?576:1080;
  block(0,82,z,end*2,19,64,graphite);
  solid(0,z,end*2,64,101,82);
  for(const s of [-1,1]){
   let x=s*(z===-3490?267:423);
   block(x,-3,z,51,390,37,metal,0,0,.5);
   solid(x,z,42,37,397);
   for(const d of [-1,1]){
    beam([x,106,z+d*20],[x,385,z+d*10],5,cyan,2);
    for(let j=1;j<=9;j++)beam([x,390-j*14,z+16],[x+d*j*25,95,z+17],2.8,j===9?gold:metal,j===9?2:0);
   }
   beam([-end,92,z+s*33],[end,92,z+s*33],4,pink,2);
   beam([-end,103,z+s*18],[end,103,z+s*18],5,s>0?cyan:gold,4,s*88);
  }
  mount(b);
 }
 // Commuter traffic, cargo ferries and elevated light rail.
 for(let i=0;i<(gpu?(low?14:26):6);i++){
  const b=batch(!gpu),{block,beam}=b,s=i%2?1:-1;
  const ferry=i<5,train=i>=5&&i<8;
  const light=i%3?cyan:gold,offset=rand()*7600;
  const x=s*(135+rand()*168),y=ferry?1:train?106:135+rand()*395;
  if(ferry){
   block(0,0,0,29,12,108,graphite,0,0,1,.8);
   block(0,11,27*s,20,13,24,metal);
   block(0,18,27*s,21,3,25,gold,2);
   for(let j=-2;j<=2;j++)block(0,12,(j*12-15)*s,22,6,10,j%2?0xb4494b:0x358294);
   for(const sign of [-1,1])beam([sign*12,.3,s*41],[sign*24,.3,s*147],1.5,0x90bdca);
  }else if(train){
   for(let n=-2;n<=2;n++){
    block(n*30,0,0,29,10,9,metal);
    block(n*30,4,0,28,4,10,cyan,2);
   }
  }else{
   block(0,0,0,8,4,24,metal,0,0,.65,.55);
   block(0,1,0,20,1.8,6,graphite);
   for(let f of [-1,1])block(f*3,1,11*s,1.7,1.6,12,light,2);
  }
  mount(b,(m,t)=>{
   if(train)m.position.set(((t*82+offset)%1860-930)*s,y,[-3490,-6140,3110][i-5]+s*11);
   else m.position.set(x+Math.sin(.4*t+i)*21,y,1100-((offset+t*(ferry?15:124))%7600)*s-(s<0?7600:0));
  });
 }
 const mirror=new T.Scene(),reflected=new T.Group();mirror.add(reflected);
 const target=gpu?new T.WebGLRenderTarget(low?320:576,low?180:324):null;
 if(gpu){
  uniforms.harbor={value:target.texture};
  for(const m of buildings)reflected.add(new T.Mesh(m.geometry,mat));
  for(const o of motion){o.echo=new T.Mesh(o.m.geometry,mat);reflected.add(o.echo)}
  reflected.scale.y=-1;
 }
 const local=p=>[p.x-city.position.x,p.z-city.position.z];
 return {mirror,
  reflect(renderer,camera){
   reflected.position.copy(city.position);
   reflected.visible=city.visible;
   renderer.setRenderTarget(target);renderer.render(mirror,camera);renderer.setRenderTarget(null);
  },
  update(p,t){
   city.position.set(Math.round(p.x/36000)*36000,0,Math.round(p.z/36000)*36000);
   city.visible=city.position.distanceToSquared(p)<2.9e8;
   for(const {m,move,echo} of motion){move(m,t);if(echo)echo.position.copy(m.position)}
  },
  height(p){
   const [x,z]=local(p);
   let h=0;
   for(const box of lots.get(grid(x,z))||[]){
    if(Math.abs(x-box.x)<box.xr&&Math.abs(z-box.z)<box.zr)h=Math.max(h,box.h);
   }
   return h;
  },
  strike(p){
   const [x,z]=local(p);
   if(arches.some(([cx,y,cz,r])=>Math.abs(z-cz)<17&&Math.abs(Math.hypot(x-cx,p.y-y)-r)<22))return true;
   return (lots.get(grid(x,z))||[]).some(box=>p.y>box.bottom-3&&p.y<box.h+3&&Math.abs(x-box.x)<box.xr+3&&Math.abs(z-box.z)<box.zr+3);
  }
 };
}
