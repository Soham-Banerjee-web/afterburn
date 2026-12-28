import * as T from './three.lib.js';
import {glow} from './jet.js';
const V=T.Vector3;
export function effects(scene){
 const active=[],pool={},trails=[];
 const streak=new T.CylinderGeometry(1,1,1,6).rotateX(Math.PI/2);
 const fragment=new T.BoxGeometry(1,.32,1.6);
 const Y=new V(0,0,1);
 function spawn(kind,p,v,life,size,color,width=1){
  const bin=pool[kind]??=[];
  let mesh=bin.pop();
  if(!mesh){
   if(kind==='debris')mesh=new T.Mesh(fragment,new T.MeshPhongMaterial());
   else if(kind==='bolt')mesh=new T.Mesh(streak,new T.MeshBasicMaterial());
   else mesh=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:kind==='smoke'?T.NormalBlending:T.AdditiveBlending}));
  }
  scene.add(mesh);mesh.material.color.set(color);mesh.material.opacity=1;mesh.position.copy(p);
  mesh.scale.setScalar(size);
  if(kind==='bolt'){mesh.scale.set(width,width,size);mesh.quaternion.setFromUnitVectors(Y,v.clone().normalize())}
  const a={kind,mesh,v,age:0,size,life,bin};active.push(a);return a;
 }
 function boom(p,r=1){
  spawn('flash',p,new V(),.44,330*r,0xff9a41);
  spawn('flash',p,new V(),.21,220*r,0xfff4c2);
  for(let i=0;i<22;i++){
   const v=new V().randomDirection().multiplyScalar((Math.random()*85+25)*r);
   spawn('flame',p,v.clone(),.48+Math.random()*.67,50*r, i%2?0xff6614:0xffbc43);
   if(i%2===0)spawn('debris',p,v,1.9+Math.random(),r*(1.3+Math.random()*3.6),0x322f35);
   if(i%3===0)spawn('smoke',p,v.clone().multiplyScalar(.43),2+Math.random()*1.9,93*r,0x2a292c);
   spawn('bolt',p,v.clone().multiplyScalar(1.65),.4+Math.random()*.5,11*r,0xffbc56,r*.65);
  }
 }
 function trail(){
  const a=new Float32Array(28*3),geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(a,3));
  const line=new T.Line(geo,new T.LineBasicMaterial({color:0xd4f6ff,transparent:true,depthWrite:false}));
  line.frustumCulled=false;scene.add(line);
  let n=0;
  const reset=()=>{n=0;geo.setDrawRange(0,0)};trails.push(reset);
  return (p,strength,clear)=>{
   if(clear)reset();
   const pos=geo.attributes.position;
   pos.array.copyWithin(3,0,-3);pos.setXYZ(0,p.x,p.y,p.z);pos.needsUpdate=true;
   geo.setDrawRange(0,Math.min(++n,28));line.material.opacity=strength;
  };
 }
 function tick(dt){
  for(let i=active.length-1;i>=0;i--){
   const a=active[i],{kind,mesh,v,bin}=a;
   a.age+=dt;const u=a.age/a.life;
   if(u>=1){scene.remove(mesh);bin.push(mesh);active.splice(i,1);continue}
   mesh.position.addScaledVector(v,dt);
   if(kind==='debris'){
    v.y-=50*dt;mesh.rotation.x+=dt*6;mesh.rotation.y+=dt*3;
    if(u<.73&&Math.random()<dt*29)spawn('smoke',mesh.position,new V(0,6,0),1.29,18,0x353034);
    if(u<.42)spawn('flame',mesh.position,new V(),.15,15,0xff6921);
   }else if(kind!=='bolt'){
    mesh.material.opacity=(1-u)*(kind==='smoke'?.77:1);
    mesh.scale.setScalar(a.size*(kind==='flash'?1.1-u*.56:.65+u*1.6));
   }
  }
 }
 return {spawn,boom,trail,tick,reset(){tick(200);trails.forEach(f=>f())}};
}
// Web Audio engine wash, cannon bursts and short cockpit signals.
export class AudioBus{
 constructor(){this.muted=false}
 init(){
  if(!window.AudioContext)return;
  if(this.ctx){this.ctx.resume();return}
  const c=this.ctx=new AudioContext(),g=this.gain=c.createGain();
  g.gain.value=0;g.connect(c.destination);
  const buffer=this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const wind=c.createBufferSource();wind.buffer=buffer;wind.loop=true;
  const lp=this.lp=c.createBiquadFilter();lp.type='lowpass';lp.Q.value=1.6;
  wind.connect(lp).connect(g);wind.start();
  const whine=this.whine=c.createOscillator(),amp=c.createGain();amp.gain.value=.018;
  whine.connect(amp).connect(g);whine.start();
 }
 level(active,speed=210){
  if(!this.ctx)return;const t=this.ctx.currentTime;
  this.lp.frequency.setTargetAtTime(speed*1.95,t,.13);
  this.whine.frequency.setTargetAtTime(175+speed*1.85,t,.09);
  this.gain.gain.setTargetAtTime(active&&!this.muted?.46:0,t,.04);
 }
 fx(freq,duration,volume,tone=false){
  const c=this.ctx;if(!c||this.muted)return;
  const a=c.createGain(),s=tone?c.createOscillator():c.createBufferSource(),lp=c.createBiquadFilter(),t=c.currentTime;
  if(tone){s.frequency.value=freq;lp.frequency.value=2800}else{s.buffer=this.noise;lp.frequency.value=freq;lp.frequency.exponentialRampToValueAtTime(70,t+duration)}
  a.gain.setValueAtTime(volume,t);a.gain.exponentialRampToValueAtTime(.0001,t+duration);
  s.connect(lp).connect(a).connect(this.gain);s.start();s.stop(t+duration);
 }
}
