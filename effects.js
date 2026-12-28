import {puff,breakUp,panelStep} from './impact.js';
import * as T from './three.lib.js';
import {glow} from './jet.js';
const V=T.Vector3;
export function effects(scene,low,ground){
 const active=[],pool={},trails=[];
 const streak=new T.CylinderGeometry(1,1,1,6).rotateX(Math.PI/2);

 const Y=new V(0,0,1);
 function spawn(kind,p,v,life,size,color,width=1){
  const bin=pool[kind]??=[];
  let mesh=bin.pop();
  if(!mesh){
   if(kind==='bolt'||kind==='drop'||kind==='spark')mesh=new T.Mesh(streak,new T.MeshBasicMaterial());
   else mesh=new T.Sprite(new T.SpriteMaterial({map:['spray','fire','soot'].includes(kind)?puff():glow,transparent:true,depthWrite:false,blending:['smoke','soot','spray'].includes(kind)?T.NormalBlending:T.AdditiveBlending}));
  }
  mesh.visible=true;scene.add(mesh);mesh.material.color.set(color);mesh.material.opacity=1;mesh.position.copy(p);
  mesh.scale.setScalar(size);
  if(kind==='bolt'||kind==='spark'||kind==='drop'){mesh.scale.set(width,width,size);mesh.quaternion.setFromUnitVectors(Y,v.clone().normalize())}
  const a={kind,mesh,v,age:0,size,life,bin,width};active.push(a);return a;
 }
 // The projectile is a point. Its luminous streak occupies only the path already travelled.
 function tracer(origin,v,hostile){
  const a=spawn('bolt',origin,v,2.15,.01,hostile?0xff5826:0xffd974,hostile?.32:.088);
  a.tip=origin.clone();a.prev=origin.clone();a.hostile=hostile;a.mesh.visible=false;
  return a;
 }
 function advanceRound(a,dt){
  const {v,tip,mesh,prev}=a;
  prev.copy(tip);
  const drag=Math.exp(-.185*dt);
  tip.addScaledVector(v,(1-drag)/.185);tip.y-=4.905*dt*dt;
  v.multiplyScalar(drag);v.y-=9.81*dt;
  const dir=v.clone().normalize(),length=Math.min(a.age*(a.hostile?920:1040),.032*v.length());
  mesh.position.copy(tip).addScaledVector(dir,-length*.5);
  mesh.quaternion.setFromUnitVectors(Y,dir);
  const width=a.hostile?.31:Math.min(.44,.064+a.age*.9);
  mesh.scale.set(width,width,length);mesh.visible=true;
 }
 function boom(jet,v,kind='Shot down'){
  breakUp(scene,jet,v,kind,active,spawn,low,ground);
 }
 function pair(jet,speed,n){
  const embers=[];
  for(const side of [-1,1]){
   const q=jet.quaternion;
   const p=new V(2.84*side,.18,3.7).applyQuaternion(q).add(jet.position);
   const v=new V(side*(31+5*n),32-12*n,-speed*.95).applyQuaternion(q);
   const ember=spawn('decoy',p,v,2.55,4.2,0xffb452);
   ember.wash=new V(0,0,-speed*.93).applyQuaternion(q);
   embers.push(ember);ember.cool=0;ember.phase=n+side;
   spawn('flash',p,new V(),.13,4.6,0xffc36c);
  }
  return embers;
 }
 // Each sample retains the original wingtip position as the jet flies away.
 // Two helical filaments circulate in opposite senses on the left and right wings.
 function vortex(side){
  const path=[],length=38;
  const lines=[0,1,2].map(index=>{
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(length*3),3));
   const line=new T.Line(geo,new T.LineBasicMaterial({color:0xe4f6ff,transparent:true,depthWrite:false}));
   line.frustumCulled=false;line.visible=false;scene.add(line);return line;
  });
  const clear=()=>{path.length=0;for(const l of lines)l.visible=false};
  trails.push(clear);
  return (point,strength,rotation,dt)=>{
   for(const sample of path)sample.age+=dt;
   if(!path.length&&strength<.035)return;
   if(!path.length||path[0].age>.012)path.unshift({point,age:0,strength,rotation:rotation.clone()});
   if(path.length>length)path.pop();
   if(!path.some(q=>q.strength>.035&&q.age<.72)){clear();return}
   const peak=Math.max(...path.map(q=>q.strength*Math.exp(-q.age*7)));
   lines.forEach((line,j)=>{
    const pos=line.geometry.attributes.position;
    for(let i=0;i<path.length;i++){
     const sample=path[i],t=sample.age,phase=t*29*side+j*Math.PI;
     const radius=j===0?0:Math.min(.92,t*2.65)*sample.strength;
     const p=new V(radius*Math.cos(phase)-side*t*.58,radius*Math.sin(phase)-t*1.16,0)
      .applyQuaternion(sample.rotation).add(sample.point);
     pos.setXYZ(i,p.x,p.y,p.z);
    }
    line.visible=peak>.018;line.material.opacity=peak*(j===0?.88:.48);
    line.geometry.setDrawRange(0,path.length);pos.needsUpdate=true;
   });
   if(strength>.08&&path[0].age===0){
    const velocity=new V(-side*1.9,-2.8,3).applyQuaternion(rotation);
    const mist=spawn('mist',point,velocity,.42,1.24,0xd3edfc);
    mist.strength=strength;mist.mesh.material.opacity=strength*.09;
   }
  };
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
   if(u>=1){scene.remove(mesh);bin?.push(mesh);active.splice(i,1);continue}
   if(a.tip){advanceRound(a,dt);continue}
   mesh.position.addScaledVector(v,dt);
   if(kind==='smoke'){
    v.x+=(7-v.x)*dt*.69;v.z+=(-3-v.z)*dt*.48;
    v.y+=(11-v.y)*dt*.8;mesh.material.rotation+=dt*.29;
   }else if(kind==='flame'){v.multiplyScalar(Math.exp(-2.15*dt));v.y+=28*dt}
   if(kind==='decoy'){
    v.multiplyScalar(Math.exp(-dt*.86));v.y-=dt*13;
    a.wash.multiplyScalar(Math.exp(-dt*.86));
    mesh.scale.setScalar(a.size*(1+u*2.3+Math.sin(a.age*39+a.phase)*.13));
    mesh.material.opacity=1-u*u;
    a.cool-=dt;
    if(a.cool<=0){
     a.cool=low?.052:.032;
     const p=mesh.position;
     // Hot sparks remain in the slipstream before the smoke disperses.
     spawn('flash',p,a.wash.clone(),.15,2.12+u*4,0xfffbe2);
     if(u<.68)spawn('flash',p,a.wash.clone(),.24,3+u*3,0xff7f19);
     spawn('smoke',p,a.wash.clone(),1.1,3.3+u*8,0xeadfcd);
    }
    continue;
   }
   if(kind==='panel'){panelStep(a,dt,spawn);continue}
   if(kind==='spark'||kind==='drop'){
    v.multiplyScalar(Math.exp(-dt*1.26));v.y-=9.81*dt;
    mesh.quaternion.setFromUnitVectors(Y,v.clone().normalize());
    const width=a.width*(1-u*u);
    mesh.scale.set(width,width,Math.min(a.size,v.length()*.042));
    if(mesh.position.y<0)a.age=a.life;
   }else if(kind==='spray'){
    v.multiplyScalar(Math.exp(-dt*1.14));v.y-=9.81*dt;
    mesh.scale.setScalar(a.size*(.27+1.62*Math.sqrt(u)));
    mesh.material.opacity=.83*(1-u)*Math.min(1,a.age*19);
    mesh.material.rotation+=dt*.32;
    if(mesh.position.y< -a.size*.22)a.age=a.life;
   }else if(kind==='soot'||kind==='fire'){
    const fire=kind==='fire';
    v.multiplyScalar(Math.exp(-dt*(fire?2.32:1.68)));v.y+=dt*(fire?18:11);
    mesh.material.rotation+=dt*(fire?1.3:.42);
    mesh.scale.setScalar(a.size*(fire?.32+1.22*Math.sin(Math.PI*u):.42+1.68*Math.sqrt(u)));
    mesh.material.opacity=fire?Math.pow(1-u,1.4):.95*(1-u)*Math.min(1,u*9);
    if(fire)mesh.material.color.setRGB(1,.48*(1-u)**4+.028,.075*(1-u)**7);
   }else if(kind==='mist'){
    mesh.material.opacity=a.strength*(1-u)**2*.11;mesh.scale.setScalar(.76+u*2.35);
   }else if(kind!=='bolt'){
    mesh.material.opacity=(1-u)*(kind==='smoke'?.77:1);
    mesh.scale.setScalar(a.size*(kind==='flash'?1.1-u*.56:.65+u*1.6));
   }
  }
 }
 return {spawn,boom,pair,trail,vortex,tracer,tick,reset(){tick(200);trails.forEach(f=>f())}};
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
  this.lp.frequency.setTargetAtTime(Math.max(30,speed*1.95),t,.13);
  this.whine.frequency.setTargetAtTime(175+speed*1.85,t,.09);
  this.gain.gain.setTargetAtTime(active&&!this.muted?(speed?.46:.18):0,t,speed?.04:.46);
 }
 fx(freq,duration,volume,tone=false){
  const c=this.ctx;if(!c||this.muted)return;
  const a=c.createGain(),s=tone?c.createOscillator():c.createBufferSource(),lp=c.createBiquadFilter(),t=c.currentTime;
  if(tone){s.frequency.value=freq;lp.frequency.value=2800}else{s.buffer=this.noise;lp.frequency.value=freq;lp.frequency.exponentialRampToValueAtTime(70,t+duration)}
  a.gain.setValueAtTime(volume,t);a.gain.exponentialRampToValueAtTime(.0001,t+duration);
  s.connect(lp).connect(a).connect(this.gain);s.start();s.stop(t+duration);
 }
}
