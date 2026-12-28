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
// The shader uses different finishes on the canopy, painted skin and exhaust petals.
function finish(){
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.39,roughness:.49});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.alloy={value:alloy};
  shader.vertexShader='varying vec3 airPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nairPos = position;');
  shader.fragmentShader='uniform sampler2D alloy; varying vec3 airPos;\n'+shader.fragmentShader
   .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    vec3 q=airPos;
    float glass=step(.858,q.y)*step(q.z,-1.31)*step(abs(q.x),.59)*(1.-step(abs(q.z+2.18),.056));
    float nozzle=step(4.84,q.z)*step(abs(abs(q.x)-.92),.75)*step(q.y,.75);
    float paint=step(.65,diffuseColor.r);
    metalnessFactor=mix(mix(.55,.86,nozzle),.11,max(glass,paint));
    vec4 maps=texture2D(alloy,q.xz*.97+q.y*vec2(.27,.55));
    roughnessFactor=mix(mix(maps.a,.33,nozzle),.083,glass);
    vec2 grid=abs(fract(vec2(abs(q.x)*1.84+q.z*.21,q.z*.86+abs(q.x)*.32))-.5);
    float seam=(1.-smoothstep(.004,.018,min(grid.x,grid.y)))*(1.-glass)*(1.-paint);
    float rivets=(1.-smoothstep(.008,.021,min(length(vec2(grid.x-.035,fract(q.z*8.)*.11)),length(vec2(grid.y-.026,fract(q.x*7.)*.11)))));
    float anodized=.87+.1*cos(21.*atan(q.x-sign(q.x)*.92,q.y-.02))+.08*sin(16.*q.z);
    diffuseColor.rgb*=mix(1.-.37*seam+.12*rivets,anodized,nozzle);
    float painted=step(.25,diffuseColor.r)*step(diffuseColor.b,.08);
    diffuseColor.rgb*=mix(vec3(.69,.78,.97),vec3(1.),max(painted,paint));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.039,.059),glass);
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    normal=normalize(normal+(maps.rgb-vec3(.5,.5,.97))*(1.-glass)*.38+vec3(dFdx(seam),dFdy(seam),0.)*.072);
    diffuseColor.rgb*=.74+.26*smoothstep(.07,.62,abs(abs(q.x)-1.46)+abs(q.y-.2));`)
   .replace('#include <opaque_fragment>',`
    vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    vec3 sky=mix(vec3(.021,.026,.072),vec3(.4,.5,.84),smoothstep(-.24,.32,R.y));
    float spec=pow(max(0.,dot(R,normalize(vec3(.49,.276,-.93)))),mix(95.,14.,roughnessFactor));
    float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    vec3 env=sky*.51+vec3(.52,.2,.085)*exp(-abs(R.y-.11)*9.)+vec3(1.,.58,.25)*spec*2.45;
    outgoingLight+=env*(.1+metalnessFactor*.34+rim*.46+glass*.44)*(1.-roughnessFactor);
    outgoingLight+=vec3(.18,.038,.002)*paint;
    outgoingLight+=glass*vec3(.025,.1,.24)*(.72+.28*R.y);
    outgoingLight+=nozzle*vec3(.064,.105,.22)*smoothstep(5.48,6.03,q.z);
    outgoingLight+=vec3(.025,.16,.26)*smoothstep(.45,.95,diffuseColor.b)*step(diffuseColor.r,.1);
    
    #include <opaque_fragment>`);
 };
 return mat;
}
export const cannonMount=(side)=>new V(4.05*side,.29,-1.27);
export function cannonPorts(plane){
 return [-1,1].map(side=>{
  const port=plane.getObjectByName('port'+side);
  const flash=flare(0xff9830,2.22,0),core=flare(0xffedab,.92,0);
  flash.position.z=-.12;core.position.z=-.18;port.add(flash,core);
  return {port,flash,core,side,lit:0};
 });
}
// Airframe coordinates are in metres. The nose faces local -Z.
export function airframe(hostile=false,model=0){
 const plane=new T.Group(),parts=[],lines=[],orange=hostile?0xec3029:[0xff8720,0x22ffe5,0xff336e][model];
 function add(g,color){
  if(g.index)g=g.toNonIndexed();
  g.deleteAttribute('uv');g.computeVertexNormals();
  let c=new T.Color(color),a=[];
  for(let i=0;i<g.attributes.position.count;i++)a.push(c.r,c.g,c.b);
  g.setAttribute('color',new T.Float32BufferAttribute(a,3));parts.push(g);
 }
 function tri(a,b,c,color){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c],3));add(g,color);
 }
 function patch(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}
 function loft(x,rows,n=16){
  let prev;
  for(const [z,y,w,h,col] of rows){
   const ring=Array.from({length:n},(_,i)=>{let a=2*Math.PI*i/n;return [x+w*Math.sin(a),y+h*Math.cos(a),z]});
   if(prev)for(let i=0;i<n;i++){let j=(i+1)%n;patch(prev[i],ring[i],ring[j],prev[j],col)}
   prev=ring;
  }
 }
 function plate(coords,col,thickness=.09){
  const lower=coords.map(([x,y,z])=>[x,y-thickness,z]);
  for(let i=1;i<coords.length-1;i++){
   tri(coords[0],coords[i],coords[i+1],col);
   tri(lower[0],lower[i+1],lower[i],0x36404b);
  }
  coords.forEach((a,i)=>{let j=(i+1)%coords.length;patch(a,coords[j],lower[j],lower[i],0x505b67)});
 }
 function stripe(a,b,w,col){
  const p=new V(...a),q=new V(...b),v=q.clone().sub(p);
  add(new T.BoxGeometry(w,w,v.length()).applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,0,1),v.normalize())).translate(...p.lerp(q,.5).toArray()),col);
 }
 loft(0,[[-9.85,.08,.015,.012],[-7.4,.14,.38,.35,0x182132],[-7.34,.14,.39,.35,0x0b111d],[-6.3,.16,.55,.49,0x444f60],[-5,.14,.76,.69,0x8291a0],[-3,.07,1,.84,0x73808d],[-.3,.08,1.4,.71,0x808d99],[3,.04,1.34,.58,0x5c6978],[5.1,.09,.82,.33,0x525e6c],[6.25,.09,.01,.01,0x414c5a]]);
 loft(0,[[-5.45,.62,.02,.02],[-4.96,.71,.27,.21,0x0c1424],[-4.42,.8,.48,.47,0x292f3b],[-4,.84,.53,.595,0x2a3748],[-3.5,.85,.54,.64,0x3c4e5a],[-2.26,.8,.49,.56,0x283443],[-2.13,.8,.5,.55,0x151d27],[-1.28,.71,.39,.35,0x36434f],[-.28,.67,.17,.12,0x687481]],20);
 for(const s of [-1,1]){
  const pt=(x,z,y=.11)=>[s*x,y,z],p=(x,z)=>pt(x,z,.127);
  plate([pt(.65,-5.2),pt(2.08,-2.13),pt(6.52,2.2),pt(6.34,3.15),pt(2.05,3.65),pt(.7,2.9)],0x7b899a,.22);
  plate([pt(1.21,2.2,.04),pt(4.05,5.3,.04),pt(3.67,6.7,.04),pt(1.07,5.99,.04)],0x677686,.12);
  patch(p(6.03,1.74),p(6.36,2.08),p(6.19,3.16),p(5.87,3.2),orange);
  patch(p(2,-2.18),p(6,1.72),p(5.9,1.92),p(2,-1.86),0xb0b4b6);
  patch(p(2.1,2.84),p(5.9,2.59),p(5.8,3.18),p(2.1,3.59),0x596777);
  patch(p(1.91,-1.87),p(4.3,.77),p(3.42,2.67),p(1.87,2.81),0x687889);
  for(let [a,b] of [[[2,2.85],[6.32,2.54]],[[4.17,2.69],[4.04,3.39]],[[3.2,2.76],[3.14,3.49]],[[2.3,2.85],[2.3,-1.4]],[[3.41,2.74],[4.32,.74]],[[5.74,2.55],[5.91,1.7]]])
   stripe(p(...a),p(...b),.027,0x343d49);
  stripe(pt(1.6,5.2,.06),pt(3.88,5.88,.06),.036,0x333e4b);
  stripe(pt(3.93,5.23,.06),pt(3.56,6.64,.06),.14,orange);
  loft(s*.92,[[-3,-.17,.36,.24],[-2.36,-.13,.76,.52,0x273242],[-1,.01,.84,.7,0x738495],[1.64,.08,.82,.74,0x687785],[3.73,.06,.79,.71,0x556372],[4.79,.02,.74,.67,0x465566],[4.9,.02,.73,.66,0x252f3b],[5.23,.02,.75,.66,0x6b6870],[5.34,.02,.75,.67,0x282d35],[6.07,.02,.59,.54,0x4b4951],[6.09,.02,.51,.47,0x171922],[5.79,.02,.46,.43,0xc43f13]],20);
  for(let i=0;i<16;i++){
   let a=i*Math.PI/8;
   stripe(pt(.92+.744*Math.cos(a),5.34,.02+.672*Math.sin(a)),pt(.92+.594*Math.cos(a),6.08,.02+.54*Math.sin(a)),.04,0x262c34);
  }
  const fin=(y,z,offset=0)=>pt(1.23+y*.45+offset+.17*(z-3),z,y);
  patch(fin(.26,1.43),fin(2.87,4.11),fin(2.67,5.21),fin(.26,4.92),0x152135);
  patch(fin(.45,1.95,.01),fin(2.09,3.64,.01),fin(2.02,4.93,.01),fin(.45,4.66,.01),0x26334a);
  patch(fin(2.14,3.38,.018),fin(2.5,3.75,.018),fin(2.37,5.17,.018),fin(2,5.11,.018),orange);
  for(const side of [-.029,.029]){
   const F=(y,z)=>fin(y,z,side);
   patch(F(2.14,3.38),F(2.52,3.8),F(2.4,5.17),F(2,5.11),orange);
   patch(F(1.93,3.21),F(2,3.28),F(1.89,5.09),F(1.82,5.08),0x25dffc);
   patch(F(1.63,3.49),F(1.63,3.77),F(1.05,4.21),F(.86,4.21),0xf7faff);
   patch(F(.86,4.21),F(1.05,4.21),F(1.63,4.61),F(1.63,4.82),0xf7faff);
   stripe(F(.28,4.39),F(1.89,4.73),.026,0x0d1324);
  }
  stripe(fin(.28,1.43),fin(2.87,4.11),.085,0x8994a1);
  stripe(fin(2.87,4.11),fin(2.67,5.21),.078,0x202937);
  stripe(fin(2.67,5.21),fin(.26,4.92),.076,0x202838);
  for(let j=0;j<7;j++)stripe(pt(.19,2+j*.18,.685-j*.018),pt(.55,2+j*.18,.69-j*.018),.07,0x273341);
  const port=new T.Group();port.name='port'+s;port.position.copy(cannonMount(s));plane.add(port);
  // Visible, fixed forward-firing wing-root gun pods. The port transform is also the barrel tip.
  const tube=(z,r,length,col)=>add(new T.CylinderGeometry(r,r,length,12).rotateX(Math.PI/2).translate(port.position.x,port.position.y,z+1.17),col);
  tube(-1.94,.084,1,0x293444);tube(-2.345,.116,.19,0x171e29);tube(-2.16,.099,.066,0x959ba2);
  loft(port.position.x,[[-.33,.29,.126,.13],[-.01,.25,.224,.204,0x4e5a65],[1.23,.21,.222,.19,0x607183],[1.97,.12,.065,.045,0x424e59]],12);
  if(!hostile){
   // Leading-edge extensions, intake lips, access panels and recessed cooling vents.
   plate([pt(.54,-5.8,.21),pt(1.4,-3.41,.22),pt(2.3,-1.75,.23),pt(.7,.33,.21)],0x465772,.15);
   patch(pt(.81,-3.38,.11),pt(1.52,-2.98,.11),pt(1.38,-2.97,-.48),pt(.8,-3.33,-.5),0x0d1924);
   stripe(pt(.81,-3.38,.12),pt(1.51,-2.97,.14),.078,0x91a2af);
   patch(pt(1.51,-2.97,.12),pt(1.38,-2.97,-.48),pt(1.63,-.13,-.4),pt(1.76,.08,.12),0x5c6b83);
   for(let j=0;j<6;j++)stripe(pt(1.72,-1.64+.115*j,.153),pt(2.04,-1.33+.115*j,.153),.056,0x202a38);
   for(let j=0;j<4;j++)stripe(pt(2.32+.108*j,3.23,.148),pt(2.38+.108*j,2.93,.148),.036,0xe7e9e8);
   stripe(pt(5.8,1.58,.143),pt(5.59,3.22,.143),.082,0x18c9ea);
   stripe(pt(2.74,4.12,.076),pt(2.35,6.32,.076),.026,0x202a41);
   stripe(pt(1.83,5.88,.079),pt(3.44,6.21,.079),.12,0x253044);
   stripe(pt(3.66,5.13,.08),pt(3.36,6.54,.08),.09,0x15e8ff);
   for(const x of [3.12,4.96,5.54]){
    const z=(x-3.12)*.62;
    stripe(pt(x,.78+z,-.08),pt(x,.94+z,-.39),.17,0x333c52);
    stripe(pt(x,1.61+z,-.08),pt(x,1.61+z,-.39),.17,0x333c52);
    loft(x*s,[[-1.61+z,-.44,.012,.012],[-1.2+z,-.44,.093,.093,0x2a3241],[-.9+z,-.44,.109,.109,0xbbc8d9],[-.76+z,-.44,.11,.11,orange],[1.93+z,-.44,.112,.112,0xb7c6da],[2.03+z,-.44,.116,.116,0x252b3a]],10);
    for(const f of [-1,1]){
     tri(pt(x,1.21+z,-.44),pt(x+.33*f,2+z,-.44),pt(x,1.96+z,-.44),0x7a89a2);
     tri(pt(x,1.35+z,-.44),pt(x,1.99+z,-.44+.31*f),pt(x,1.98+z,-.44),0x919ab2);
    }
   }
   // Concentric exhaust rings and turbine vanes inside each nozzle.
   loft(s*.92,[[5.78,.02,.47,.455],[5.77,.02,.014,.014,0x3c4ea1],[5.92,.02,.015,.015,0xc7ffff],[5.93,.02,.32,.31,0x82dcff],[5.96,.02,.34,.33,0xe5ffff]],24);
   for(let j=0;j<16;j++){
    const a=j*Math.PI/8;
    stripe(pt(.92+.47*Math.cos(a),6.04,.02+.44*Math.sin(a)),pt(.92+.27*Math.cos(a+.3),5.92,.02+.27*Math.sin(a+.3)),.037,0x495482);
   }
   loft(3.92*s,[[-.8,-.33,.01,.01],[.15,-.33,.119,.119,0x202632],[2.55,-.33,.119,.119,0xadb6bf],[2.71,-.33,.1,.1,orange]],8);
   const light=flare(s>0?0x27ffae:0xff2620,.7);light.position.set(...pt(6.43,2.73,.18));plane.add(light);
  }
 }
 if(!hostile){
  stripe([0,.755,-.42],[0,1.16,-.12],.072,0x111933);
  stripe([0,.64,3.5],[0,.91,3.68],.072,0x303e52);
  stripe([0,.09,-9.76],[0,.09,-10.25],.051,0x989ca2);
 }
 const body=new T.Mesh(T.mergeGeometries(parts),finish());
 if(model){
  const pos=body.geometry.attributes.position,col=body.geometry.attributes.color;
  for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   // Keep the cannon pods and engine centre lines fixed while changing planform.
   if(Math.abs(x)>1.68&&y<=.145&&z<3.7){
    const r=Math.max(0,Math.abs(x)-2);
    if(model===1){z+=r*.34;x*=1+r*.029}
    else{z-=r*.31;x*=1+r*.048}
   }
   if(Math.abs(x)>1.25&&y>.42&&z>1.35){
    x+=Math.sign(x)*y*(model===1?.36:-.23);
    y*=model===1?.76:1.09;
   }
   if(z<-5)z+=(z+5)*(model===1?.17:-.13);
   pos.setXYZ(i,x,y,z);
   if(Math.abs(col.getX(i)-col.getZ(i))<.24&&col.getX(i)<.61){
    const m=model===1?.31:1.56;
    col.setXYZ(i,col.getX(i)*m,col.getY(i)*m,col.getZ(i)*m);
   }
  }
  body.geometry.computeVertexNormals();
 }
 plane.add(body);
 return plane;
}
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
 float radius=.432*(1.-.27*u)*pulse;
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
  const root=new T.Group();root.position.set(.92*side,.02,6.015);plane.add(root);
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
   jet.scale.z=(1.56+power*6.57)*flicker;
   uniforms.power.value=power;uniforms.clock.value=time+side*.4;
   core.material.opacity=.67+.33*power;hot.scale.setScalar(1.78+1.57*power);
   hot.material.opacity=.52+power*.34;
   aura.position.z=jet.scale.z*.53;aura.material.opacity=.11+.21*power;
  }
 };
}
