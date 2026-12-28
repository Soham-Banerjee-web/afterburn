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
// Airframe coordinates are in metres. The nose faces local -Z.
export function airframe(hostile=false){
 const plane=new T.Group(),parts=[],lines=[],orange=hostile?0xec3029:0xff6221;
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
 loft(0,[[-9,.08,.015,.012],[-6.3,.16,.55,.49,0x444f60],[-5,.14,.76,.69,0x8291a0],[-3,.07,1,.84,0x73808d],[-.3,.08,1.4,.71,0x808d99],[3,.04,1.34,.58,0x5c6978],[5.1,.09,.82,.33,0x525e6c],[6.25,.09,.01,.01,0x414c5a]]);
 loft(0,[[-5.45,.62,.02,.02],[-4.4,.8,.46,.47,0x292f3b],[-3.5,.85,.54,.64,0x3c4e5a],[-2.26,.8,.49,.56,0x283443],[-2.13,.8,.5,.55,0x151d27],[-1.28,.71,.39,.35,0x36434f],[-.28,.67,.17,.12,0x687481]],20);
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
  const fin=(y,z,offset=0)=>pt(1.27+y*.39+offset,z,y);
  patch(fin(.26,1.43),fin(2.87,4.11),fin(2.67,5.21),fin(.26,4.92),0x303d50);
  patch(fin(.45,1.95,.01),fin(2.09,3.64,.01),fin(2.02,4.93,.01),fin(.45,4.66,.01),0x525e6f);
  patch(fin(2.14,3.38,.018),fin(2.5,3.75,.018),fin(2.37,5.17,.018),fin(2,5.11,.018),orange);
  stripe(fin(.28,1.43),fin(2.87,4.11),.085,0x8994a1);
  stripe(fin(2.87,4.11),fin(2.67,5.21),.078,0x202937);
  stripe(fin(2.67,5.21),fin(.26,4.92),.076,0x202838);
  for(let j=0;j<7;j++)stripe(pt(.19,2+j*.18,.685-j*.018),pt(.55,2+j*.18,.69-j*.018),.07,0x273341);
  if(!hostile){
   loft(3.92*s,[[-.8,-.33,.01,.01],[.15,-.33,.119,.119,0x202632],[2.55,-.33,.119,.119,0xadb6bf],[2.71,-.33,.1,.1,orange]],8);
   const light=flare(s>0?0x27ffae:0xff2620,.7);light.position.set(...pt(6.43,2.73,.18));plane.add(light);
  }
 }
 const body=new T.Mesh(T.mergeGeometries(parts),new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x434852,shininess:22}));
 plane.add(body);
 return plane;
}
export function engines(plane){
 const jets=[];
 for(let side of [-1,1]){
  const root=new T.Group();root.position.set(.92*side,.02,5.96);plane.add(root);
  const jet=new T.Mesh(new T.ConeGeometry(.49,1,18,1,true).rotateX(Math.PI/2).translate(0,0,.5),
   new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){float f=1.-v.y; gl_FragColor=vec4(1.,.21+.38*f,.045+.2*f,pow(f,1.7)*.85);}`}));
  const hot=flare(0xff631b,2.7),core=flare(0xffc580,1.52);
  hot.position.z=.45;core.position.z=.21;
  root.add(jet,hot,core);jets.push({jet,hot});
 }
 return (speed,time)=>{
  const power=Math.max(0,(speed-130)/210);
  for(const {jet,hot} of jets){
   jet.scale.z=(1+power*6.1)*(.94+.06*Math.sin(time*82));
   hot.scale.setScalar(1.95+power*2.2);hot.material.opacity=.61+power*.39;
  }
 };
}
