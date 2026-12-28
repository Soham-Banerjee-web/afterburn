import * as T from './three.lib.js';
const V=T.Vector3,rand=Math.random;
const partitions=new WeakMap();
// Keep skin, canopy, exhaust and wing triangles from the actual airframe.
// Every section gets a local pivot so it tumbles about its own centre of mass.
function panels(source){
 if(partitions.has(source))return partitions.get(source);
 const points=source.attributes.position,idx=source.index.array;
 const bins=Array.from({length:9},()=>[]);
 for(let i=0;i<idx.length;i+=3){
  const j=idx[i],x=points.getX(j),y=points.getY(j),z=points.getZ(j);
  const side=x>0?1:0;
  const id=Math.abs(x)>3?side:y>1&&z>1?2+side:z>3?4+side:z< -3?6:7+side;
  bins[id].push(j,idx[i+1],idx[i+2]);
 }
 const sections=bins.filter(x=>x.length).map(indices=>{
  const geo=new T.BufferGeometry(),pivot=new V();
  for(const k in source.attributes)geo.setAttribute(k,source.attributes[k]);
  geo.setIndex(indices);
  for(const i of indices){pivot.x+=points.getX(i);pivot.y+=points.getY(i);pivot.z+=points.getZ(i)}
  pivot.divideScalar(indices.length);
  return {geo,pivot};
 });
 partitions.set(source,sections);
 return sections;
}
// Generate a softly lit, irregular puff once, reused by foam, fire and smoke.
let cloud;
export function puff(){
 if(cloud)return cloud;
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d'),pixels=ctx.createImageData(128,128);
 const grid=Float32Array.from({length:4096},rand),get=(x,y)=>grid[(x&63)+((y&63)<<6)];
 function n(x,y){
  const i=Math.floor(x),j=Math.floor(y);x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y);
  return (get(i,j)*(1-x)+get(i+1,j)*x)*(1-y)+(get(i,j+1)*(1-x)+get(i+1,j+1)*x)*y;
 }
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const d=Math.hypot(x-64,y-64)/63;
  const f=.46*n(x*.052,y*.052)+.29*n(x*.117,y*.117)+.16*n(x*.24,y*.24)+.09*n(x*.54,y*.54);
  const k=Math.min(255,151+f*139-y*.47);
  pixels.data.set([k,k,k,255*Math.max(0,Math.min(1,(.7+.59*f-d)*2.05))*(.27+f*.81)*Math.max(0,1-d*d)],(y*128+x)*4);
 }
 ctx.putImageData(pixels,0,0);cloud=new T.CanvasTexture(c);return cloud;
}
export function breakUp(scene,jet,velocity,kind,active,spawn,low,ground){
 const water=kind==='Water impact',air=kind==='Shot down';
 const p=jet.position.clone(),speed=velocity.length(),r=jet.scale.x;
 const forward=velocity.clone().normalize(),axis=forward.clone().setY(0).normalize();
 if(water)p.y=.3;
 const body=jet.children[0];
 for(const {geo,pivot} of panels(body.geometry)){
  const group=new T.Group(),part=new T.Mesh(geo,body.material);
  part.position.copy(pivot).negate();group.add(part);
  group.scale.copy(jet.scale);group.quaternion.copy(jet.quaternion);
  const offset=pivot.clone().multiplyScalar(r).applyQuaternion(jet.quaternion);
  group.position.copy(p).add(offset);
  group.position.y=Math.max(.3,group.position.y);
  const v=velocity.clone().multiplyScalar(air?.29+rand()*.4:water?.09+rand()*.12:.055+rand()*.19);
  v.addScaledVector(offset.normalize(),6+rand()*14);
  if(!air)v.y=rand()*(water?21:16)+4;
  if(kind==='Structure impact'){
   // The leading pieces hit the facade first and recoil away from it.
   v.addScaledVector(axis,-Math.max(0,v.dot(axis))-5-rand()*14);
   group.position.addScaledVector(axis,-5);
  }
  const spin=new V().randomDirection().multiplyScalar(2+rand()*6);
  scene.add(group);
  active.push({mesh:group,v,spin,age:0,life:water?2.6:4.1,kind:'panel',water,air,ground,trail:0,r});
 }
 if(water){
  // Advect the spray crown downrange. Fine droplets slow more than the heavy jets.
  for(let i=0;i<(low?36:64);i++){
   const theta=rand()*6.283,rad=6+rand()*26;
   const v=new V(Math.cos(theta)*rad,7+rand()*30,Math.sin(theta)*rad).addScaledVector(axis,speed*(.06+.14*rand()));
   const spray=spawn('spray',p,v,1+rand()*1.8,5+rand()*12,i%4?0xe2faff:0x85c0d1);
   spray.mesh.material.rotation=theta;
  }
  for(let i=0;i<(low?31:64);i++){
   const v=new V().randomDirection().multiplyScalar(14+rand()*30).addScaledVector(axis,29);
   v.y=Math.abs(v.y)+6;
   spawn('drop',p,v,1.3+rand()*1.3,.7+rand()*1.2,0xc1ecff,.068+rand()*.09);
  }
  return;
 }
 const size=(air?1.57:1)*r;
 spawn('flash',p,new V(),.24,64*size,0xff873b);
 spawn('flash',p,new V(),.093,43*size,0xffeed9);
 for(let i=0;i<(low?15:26);i++){
  const v=new V().randomDirection().multiplyScalar((6+rand()*26)*size);
  v.y=air?v.y:Math.abs(v.y);v.addScaledVector(velocity,air?.17:.027);
  if(kind==='Structure impact')v.addScaledVector(axis,-Math.max(0,v.dot(axis))-7);
  const a=spawn('fire',p,v,.48+rand()*.82,(8+rand()*17)*size,0xffcd78);
  a.mesh.material.rotation=i*1.57;
  if(i%2===0){
   const smoke=spawn('soot',p,v.clone().multiplyScalar(.68),2.5+rand()*1.9,(19+rand()*14)*size,0x554e48);
   smoke.mesh.material.rotation=i;
  }
 }
 for(let i=0;i<(low?34:65);i++){
  const v=new V().randomDirection().multiplyScalar((24+rand()*78)*Math.sqrt(size));
  if(!air)v.y=Math.abs(v.y);
  v.addScaledVector(velocity,air?.33:.046);
  spawn('spark',p,v,.34+rand()*.97,2.7*size,0xffc55a,.041*size);
 }
}
export function panelStep(a,dt,spawn){
 const {mesh,v,spin,water}=a;
 v.multiplyScalar(Math.exp(-dt*(water?.84:.4)));v.y-=9.81*dt;
 mesh.rotation.x+=spin.x*dt;mesh.rotation.y+=spin.y*dt;mesh.rotation.z+=spin.z*dt;
 const h=water?0:a.ground(mesh.position,true);
 if(mesh.position.y<=h&&v.y<0){
  if(h<=0){
   spawn('spray',mesh.position,new V(0,9,0),.88,8,0xe2faff);a.age=a.life;mesh.visible=false;return;
  }
  mesh.position.y=h+.24;v.multiplyScalar(.56);v.y*=-.52;spin.multiplyScalar(.64);
 }
 a.trail-=dt;
 if(a.trail<=0&&a.age<(water?.52:1.94)){
  a.trail=.073;
  const p=mesh.position;
  if(water)spawn('spray',p,v.clone().multiplyScalar(.23),.49,3.6,0xc5eff7);
  else{
   spawn('soot',p,new V(1,4,0),1.36,6*a.r,0x332d2d);
   if(a.age<1.15)spawn('fire',p,new V(0,2,0),.35,4*a.r,0xffad56);
  }
 }
}
