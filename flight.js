import {collisionTest} from './contact.js';
import {capacity,mount,rearm} from './stores.js';
import {circuit} from './race.js';
import {SoftwareRenderer} from './software.js';
import * as T from './three.lib.js';
import {makeWorld} from './world.js';
import {airframe,engines,cannonPorts} from './jet.js';
import {effects} from './effects.js';
const V=T.Vector3,clamp=(v,a=-1,b=1)=>Math.max(a,Math.min(b,v));
const dir=(h,p=0)=>new V(Math.sin(h)*Math.cos(p),Math.sin(p),-Math.cos(h)*Math.cos(p));
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const bearing=v=>Math.atan2(v.x,-v.z);
const approach=(old,val,rate,dt)=>old+(val-old)*(1-Math.exp(-rate*dt));
export class Flight{
 constructor(canvas,sound,low,map=0,model=0){
  this.low=low;this.map=map;this.model=model;
  this.sound=sound;
  const scene=this.scene=new T.Scene();
  const context=canvas.getContext('webgl2',{antialias:!low,powerPreference:'high-performance',alpha:false});
  this.renderer=context?new T.WebGLRenderer({canvas,context,antialias:!low}):new SoftwareRenderer(canvas);
  this.camera=new T.PerspectiveCamera(59,1,.6,35000);
  this.world=makeWorld(scene,low||!context,!!context,map);
  this.fx=effects(scene,low,this.world.ground);this.course=circuit(scene,map);
  // Collect only world and race geometry, before attaching stores or effects.
  this.player=airframe(false,model);scene.add(this.player);
  this.contact=collisionTest(scene,this.player);
  this.exhaust=engines(this.player);this.ports=cannonPorts(this.player);
  this.trails=[this.fx.vortex(-1),this.fx.vortex(1)];
  this.rack=mount(this.player);
  this.station=rearm(scene,this.world);
  this.foes=Array.from({length:5},(_,id)=>{
   const jet=airframe(true,id%3);scene.add(jet);
   return {jet,id,ports:cannonPorts(jet),p:jet.position,v:new V(),exhaust:engines(jet),trail:this.fx.trail()};
  });
 }
 resize(w,h,dpr){
  this.renderer.setPixelRatio(dpr);
  this.renderer.setSize(w,h,false);
  this.camera.aspect=w/h;
  this.camera.fov=(w<h?70:58)+(this.lens||0);this.camera.updateProjectionMatrix();
 }
 start(free,racing=false,room=null){
  this.missiles=capacity;this.rack.set(capacity);this.station.reset();
  this.racing=racing;this.room=room;this.course.start(racing);this.gate=0;this.penalty=0;
  this.waitPenalty=0;this.countdown=0;this.nextPacket=0;this.burst=0;
  if(this.rivals)for(const other of this.rivals)this.scene.remove(other.jet);
  this.rivals=[];
  this.cameraMode=0;this.orbit=0;this.wide=0;this.fx.reset();this.barrel=0;
  for(const m of [this,...this.foes])for(const port of m.ports){
   port.lit=0;port.flash.material.opacity=port.core.material.opacity=0;
  }
  this.foes.forEach(e=>e.jet.visible=false);
  Object.assign(this,{free,p:new V(0,free?295:825,0),forward:dir(0),yaw:0,pitch:0,roll:0,speed:210,
    time:0,wave:0,score:0,kills:0,health:100,heat:0,jammed:false,gun:0,cool:0,
    lock:0,target:null,enemies:[],shots:[],flash:0,hit:0,notice:'',timer:0,finish:null,
    delay:0,interval:0,distance:0,tracking:false,warning:false,camRoll:0,boost:false});
  this.player.visible=true;
  this.world.update(this.p,0);
  if(room){
   const slots=room.pilots.length;
   const spawn=i=>{
    const theta=i*Math.PI*2/slots;
    return free?new V((i-(slots-1)/2)*19,295,0):new V(770*Math.sin(theta),1535,770*Math.cos(theta));
   };
   for(const [i,pilot] of room.pilots.entries()){
    if(pilot.id===room.id){
     this.p.copy(spawn(i));this.yaw=free?0:-i*Math.PI*2/slots;
     this.forward=dir(this.yaw);
     continue;
    }
    const jet=airframe(false,pilot.jet);jet.position.copy(spawn(i));
    this.scene.add(jet);
    this.rivals.push({id:pilot.id,jet,rack:mount(jet),ports:cannonPorts(jet),p:jet.position,v:new V(),hp:100,exhaust:engines(jet),lastBurst:0});
   }
   this.player.position.copy(this.p);this.player.rotation.set(0,-this.yaw,0,'YXZ');
   this.exhaust(this.speed,0);
   this.enemies=free?[]:this.rivals.slice();
  }else if(!free)this.newWave();
  this.resetMotion();
 }
 resetMotion(){
  this.rollRate=this.pitchRate=this.lens=this.camRoll=this.surge=0;
  this.camYaw=this.yaw;this.camPitch=this.pitch;this.crash=null;
  this.forward=dir(this.yaw,this.pitch);
  this.world.splash(null);this.sprayWait=0;
  this.stunt=null;this.threat=0;this.burstLeft=0;
  this.nextLaunch=3.2;this.burnUntil=-1;this.decoys=[];
  this.foes.forEach(e=>e.burnUntil=-1);
  this.player.position.copy(this.p);this.player.rotation.set(this.pitch,-this.yaw,this.roll,'YXZ');
  this.boom=this.player.quaternion.clone();
  this.player.visible=true;this.exhaust(this.speed,this.time);
 }
 // Apply pitch around the wing axis. Keep the existing YXZ wire format
 // for the HUD and remote aircraft, including on vertical crossings.
 pitchBody(yaw,pitch,bank,amount){
  const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,-yaw,bank,'YXZ'));
  q.multiply(new T.Quaternion().setFromAxisAngle(new V(1,0,0),amount));
  const f=new V(0,0,-1).applyQuaternion(q);
  const h=Math.hypot(f.x,f.z);
  this.pitch=Math.atan2(f.y,h);
  this.yaw=h>1e-8?bearing(f):yaw;
  const right=new V(1,0,0).applyQuaternion(q);
  this.roll=Math.atan2(right.dot(new V(0,1,0).applyEuler(new T.Euler(this.pitch,-this.yaw,0,'YXZ'))),
   right.dot(new V(Math.cos(this.yaw),0,Math.sin(this.yaw))));
 }
 follow(dt){
  // Independent camera boom and gaze. The jet moves across frame before the horizon catches up.
  this.wide=approach(this.wide,this.cameraMode===3?1:0,3.24,dt);
  this.orbit=approach(this.orbit,[0,.72,1.43,0][this.cameraMode],5.2,dt);
  // Dampen the relative rotation in aircraft space. Euler angles can
  // jump by pi as the nose crosses vertical even for a smooth loop.
  const body=this.player.quaternion;
  const lag=body.clone().invert().multiply(this.boom);
  lag.x*=Math.exp(-5.6*dt);
  lag.y*=Math.exp(-(4.25-this.wide*1.32)*dt);
  lag.z*=Math.exp(-(6.8-1.3*this.wide)*dt);
  lag.w=Math.sign(lag.w||1)*Math.sqrt(Math.max(0,1-lag.x**2-lag.y**2-lag.z**2));
  this.boom.copy(body).multiply(lag);
  this.camRoll=angle(this.roll+2*Math.atan2(lag.z,lag.w));
  this.surge=approach(this.surge,this.boost?1:0,5.6,dt);
  const velocity=clamp((this.speed-218)/135);
  this.lens=approach(this.lens,velocity*6.8+this.surge*2.65+Math.abs(Math.sin(this.roll))*2.75,4.4,dt);
 }
 tell(str,time=1.6){this.notice=str;this.timer=time}
 newWave(){
  this.wave++;this.interval=0;this.health=Math.min(100,this.health+22);
  const right=dir(this.yaw+Math.PI/2);
  this.enemies=this.foes.slice(0,2+this.wave);
  for(const e of this.enemies){
   const i=e.id;
   e.p.copy(this.p).addScaledVector(dir(this.yaw),[620,1080,1280,1480,1720][i]).addScaledVector(right,[0,-336,418,-750,790][i]);
   e.p.y=Math.max(this.world.ground(e.p)+320,clamp(this.p.y+[18,124,-76,-117,152][i],560,4000));
   Object.assign(e,{yaw:this.yaw+[0,.34,-.24,2.9,-3][i],pitch:0,bank:0,hp:4,age:0,next:3+i*.82,pass:0,smoke:0});
   e.v.copy(dir(e.yaw)).multiplyScalar(160);
   e.jet.visible=true;e.trail(e.p,0,true);
  }
  if(this.wave>1)this.tell('WAVE 0'+this.wave+'   /   ARMOR RESTORED',2.2);
 }
 destroy(e,missile){
  e.jet.visible=false;e.trail(e.p,0,true);this.enemies.splice(this.enemies.indexOf(e),1);
  this.fx.boom(e.jet,e.v);this.sound.fx(410,1.7,2.4);
  const pts=(missile?500:650)+(this.tracking?0:150);this.score+=pts;this.kills++;
  this.tell('SPLASH   +'+pts);
  if(!this.enemies.length)this.interval=3.3;
 }
 end(reason){
  if(this.finish||this.crash)return;
  const impact=!['Mission complete','Course complete','Victory'].includes(reason);
  const reset=impact&&this.racing&&this.gate<this.course.path.length;
  if(!reset){
   if(this.room&&!this.free&&reason!=='Victory')this.room.send({kind:'out'});
   this.finish=reason;this.delay=impact?2.85:1.35;
  }
  if(impact){
   const water=reason==='Water impact',air=reason==='Shot down';
   const v=this.forward.clone().multiplyScalar(this.speed);
   this.crash={age:0,water,air,reset,origin:this.p.clone(),eye:this.camera.position.clone(),q:this.camera.quaternion.clone()};
   this.player.visible=false;this.fx.boom(this.player,v,reason);
   this.sound.fx(water?1320:455,water?2.4:2,2.5);
   this.sound.fx(174,1.44,2.2);
   if(water)this.world.splash(this.p,this.time,this.forward);
  }
 }
 impactView(c){
  const {age:t,water,air,origin,eye,q}=this.crash;
  const expand=1-Math.exp(-2.3*t),blend=1-Math.exp(-10*t);
  const heading=dir(this.yaw),right=dir(this.yaw+Math.PI/2);
  const focus=origin.clone().addScaledVector(heading,water?16*expand:air?this.speed*.46*(1-Math.exp(-t*.68)):5*expand);
  focus.y+=water?8*expand:air?this.forward.y*this.speed*.32*t-2*t*t:5*expand;
  const pos=focus.clone().addScaledVector(heading,-30-(water?28:18)*expand).addScaledVector(right,expand*(18+11*t));
  pos.y+=12+expand*(water?20:12);
  pos.y=Math.max(pos.y,this.world.ground(pos,true)+6);
  c.position.copy(eye).lerp(pos,blend);
  c.position.y=Math.max(2,c.position.y);
  c.up.set(0,1,0);c.lookAt(focus);
  c.quaternion.slerp(q,1-blend);
  const shock=Math.exp(-5*t)*.046;
  c.rotateX(shock*Math.sin(t*65));c.rotateZ(shock*Math.cos(t*49));
 }
 fly(dt,input){
  const {keys,x,y}=input,held=(...codes)=>codes.some(k=>keys.has(k));
  const shape=v=>{
   const a=Math.max(0,(Math.abs(v)-.038)/.962);
   return Math.sign(v)*a*(.32+.68*a*a);
  };
  let turn=clamp(shape(x)+held('ArrowRight','KeyD')-held('ArrowLeft','KeyA'));
  let pull=clamp(shape(y)+held('ArrowUp','KeyW')-held('ArrowDown','KeyS'));
  if(input.stunt&&!this.stunt){
   const loop=input.stunt==='loop';
   this.stunt={loop,age:0,duration:loop?4.45:2.64,sign:turn<-.1?-1:1,yaw:this.yaw,pitch:this.pitch,bank:this.roll};
   this.rollRate=this.pitchRate=0;
  }
  input.stunt=null;
  this.tracking=!this.stunt&&held('KeyE')&&!!this.target;
  if(this.tracking){
   const a=this.target.p.clone().sub(this.p).addScaledVector(this.target.v,.25);
   turn=clamp(angle(bearing(a)-this.yaw)*2.35);
   pull=clamp(angle(Math.atan2(a.y,Math.hypot(a.x,a.z))-this.pitch)*3.8);
   const ground=this.world.ground(this.p.clone().addScaledVector(this.forward,395));
   if(this.p.y<ground+205)pull=Math.max(pull,.85);
  }
  this.boost=held('ShiftLeft','ShiftRight');
  const speed=held('KeyB')?122:this.boost?[341,375,320][this.model]:218;
  this.speed=approach(this.speed,speed-24*Math.sin(this.pitch),.86,dt);
  // Exponential actuator response, integrated analytically for equal handling at 30/60/120 Hz.
  // A released stick damps angular velocity only. No bank or pitch target in manual flight.
  const drive=(key,rate,tau)=>{
   const v=this[key];
   // Brake quickly on release or reversal without snapping to a new attitude.
   if(!rate||v*rate<0||Math.abs(rate)<Math.abs(v))tau=.042;
   const next=approach(v,rate,1/tau,dt);
   this[key]=!rate&&Math.abs(next)<.0003?0:next;
   return rate*dt+(v-this[key])*tau;
  };
  if(this.stunt){
   const m=this.stunt;
   m.age+=dt;
   const u=Math.min(1,m.age/m.duration),a=2*Math.PI*u;
   // Ease onto and off the loop. A barrel roll also bends the flight
   // path in two axes, returning to the entry attitude after one turn.
   if(m.loop)this.pitchBody(m.yaw,m.pitch,m.bank,a-.49*Math.sin(a));
   else{
    this.roll=m.bank-m.sign*(a-.69*Math.sin(a));
    this.pitch=m.pitch+.31*Math.sin(a);
    this.yaw=m.yaw+m.sign*.23*(Math.cos(a)-Math.cos(2*a));
   }
   if(u>=1){
    this.roll=m.bank;this.pitch=m.pitch;this.yaw=m.yaw;this.stunt=null;
   }
  }else{
   if(this.tracking){
    this.rollRate=this.pitchRate=0;
    const target=-turn*[1.14,1.02,1.24][this.model];
    this.roll+=angle(target-this.roll)*(1-Math.exp(-4.65*dt));
    this.pitch+=pull*dt*.76;
   }else{
    this.roll+=drive('rollRate',-turn*[1.31,1.22,1.51][this.model],.115);
    const step=drive('pitchRate',pull*.60,.095);
    if(step)this.pitchBody(this.yaw,this.pitch,this.roll,step);
   }
   if(Math.abs(this.roll)>Math.PI)this.roll=angle(this.roll);
   if(Math.abs(this.pitch)>Math.PI){
    const delta=angle(this.pitch)-this.pitch;
    this.pitch+=delta;this.camPitch+=delta;
   }
   const bankTurn=Math.sin(this.roll)*Math.min(1,1.2*Math.abs(Math.cos(this.pitch)));
   this.yaw-=[1,.89,1.18][this.model]*bankTurn*dt*(.82+68/this.speed)*(this.tracking?1:.84);
  }
  this.forward=dir(this.yaw,this.pitch);
  const from=this.p.clone(),previous=this.player.quaternion.clone();
  this.p.addScaledVector(this.forward,this.speed*dt);
  if(this.p.y>=5100){this.p.y=5100;if(this.timer<=0)this.tell('CEILING  •  PITCH DOWN',1)}
  this.distance+=this.speed*dt;
  this.player.position.copy(this.p);this.player.rotation.set(this.pitch,-this.yaw,this.roll,'YXZ');
  this.exhaust(this.speed,this.time);
  for(let i=0;i<2;i++){
   const pos=new V(...this.player.userData.tip);pos.x*=i?1:-1;pos.applyQuaternion(this.player.quaternion).add(this.p);
   const turnLoad=Math.hypot(Math.sin(this.roll),this.stunt?.91:pull*.79)*this.speed/218;
   this.trails[i](pos,clamp((turnLoad-.49)*2.3,0,1),this.player.quaternion,dt);
  }
  const h=this.world.ground(this.p,true);
  this.sprayWait-=dt;
  if(h===0&&this.p.y<23&&this.p.y>2&&this.sprayWait<=0){
   // Jet wash entrains water during very low passes.
   const load=1-this.p.y/23;
   this.sprayWait=this.low?.048:.026;
   for(const side of [-1,1]){
    const out=dir(this.yaw+side*Math.PI/2);
    const base=this.p.clone().addScaledVector(out,4).addScaledVector(this.forward,-6);
    base.y=.12;
    this.fx.spawn('spray',base,out.multiplyScalar(5+16*load).setY(5+10*load),.58,2+load*5,0xb5e9fa);
   }
  }
  this.world.update(this.p,this.time);
  if(this.contact(from,this.p,this.player.quaternion,previous)){this.end("Structure impact");return}
  this.warning=this.p.y-h<140||this.p.y+this.forward.y*340<this.world.ground(this.p.clone().addScaledVector(this.forward,340))+60;
  if(this.p.y<h+3)this.end(h>0?'Terrain impact':'Water impact');
 }
 enemiesStep(dt){
  let best=null,rank=-Infinity;
  for(const e of this.enemies){
   e.age+=dt;e.next-=dt;e.pass-=dt;e.smoke-=dt;
   const delta=this.p.clone().sub(e.p),d=delta.length(),chase=delta.clone().addScaledVector(this.forward,this.speed*.9);
   if(d<300&&e.pass<=0)e.pass=3.7;
   const peel=(e.id%2?1:-1);
   let bank=0;
   if(e.age<4.6&&e.id<2)bank=Math.sin(e.age*1.8+e.id)*.17;
   else if(e.pass>0)bank=peel*.38;
   else bank=clamp(angle(bearing(chase)-e.yaw)*1.45+Math.sin(e.age*1.4+e.id)*.22);
   e.bank=approach(e.bank,bank,2.7,dt);
   e.yaw+=e.bank*(.44+this.wave*.048)*dt;
   const ahead=e.p.clone().addScaledVector(e.v,1.8);
   const targetY=Math.max(this.world.ground(ahead)+240,clamp(this.p.y+100*Math.sin(e.age*.66+e.id*2),450,4600));
   e.pitch=approach(e.pitch,clamp((targetY-e.p.y)*.00165,-.48,.73),2,dt);
   e.v.copy(dir(e.yaw,e.pitch)).multiplyScalar(d>1150?Math.max(275,this.speed+65):154+this.wave*11+e.id*5);
   e.p.addScaledVector(e.v,dt);e.p.y=Math.max(e.p.y,this.world.ground(e.p)+68);
   e.jet.rotation.set(e.pitch,-e.yaw,-e.bank*1.1,'YXZ');e.exhaust(280,this.time);
   e.trail(e.p,.32);
   if(e.hp<=2&&e.smoke<=0){this.fx.spawn('smoke',e.p,new V(0,9,0),1.3,21,0x303942);e.smoke=.067}
   if(e.next<=0&&d>260&&d<1700&&e.v.clone().normalize().dot(delta.clone().normalize())>.84){
    const aim=this.p.clone().addScaledVector(this.forward,this.speed*d/940).sub(e.p).normalize();
    const gun=e.ports[e.id%2];gun.lit=.055;
    this.shoot(gun.port.getWorldPosition(new V()),aim.multiplyScalar(940),'hostile');
    e.next=3+Math.random()*2-this.wave*.3;
   }
   if(this.time>=this.nextLaunch&&d>670&&d<2100&&e.age>2.6&&e.v.clone().normalize().dot(delta)>.37*d){
    this.launchThreat(e.p,e.v,false);
    this.nextLaunch=this.time+Math.max(6.8,11-this.wave);
   }
   e.range=e.p.distanceTo(this.p);
   e.dot=e.p.clone().sub(this.p).normalize().dot(this.forward);
   const weight=e.dot-e.range*.000089+(e===this.target?(this.tracking?3:.039):0);
   if(weight>rank){best=e;rank=weight}
  }
  if(this.target!==best)this.lock=0;
  this.target=best;
  const old=this.lock;
  this.lock=best&&best.dot>.935&&best.range<2350?Math.min(1,this.lock+dt*2.24):0;
  if(this.lock===1&&old<1)this.sound.fx(1040,.16,.17,true);
 }
 launchThreat(origin,v,remote){
  const aim=this.p.clone().sub(origin).normalize();
  this.shoot(origin,aim.multiplyScalar(485).addScaledVector(v,.08),'incoming');
  const m=this.shots[this.shots.length-1];
  m.damage=remote?55:28;m.target=this;
  this.sound.fx(940,.24,.46,true);
 }
 dispense(owner){
  owner.burnUntil=this.time+1.32;
  owner.burstLeft=5;owner.nextPair=this.time;
  owner.decoys=[];
 }
 countermeasures(dt,input){
  if(input.flare){
   this.dispense(this);
   this.room?.send({kind:'flare'});
   this.sound.fx(2600,.48,.85);
  }
  input.flare=false;
  for(const owner of [this,...this.rivals]){
   if(!owner.burstLeft||this.time<owner.nextPair)continue;
   const jet=owner===this?this.player:owner.jet;
   if(!jet.visible)continue;
   owner.decoys.push(...this.fx.pair(jet,owner.speed||owner.v?.length()||215,5-owner.burstLeft));
   owner.nextPair=this.time+.125;owner.burstLeft--;
  }
 }
 shoot(start,v,type,enemy=null){
  const missile=type==='missile'||type==='incoming',hostile=type==='hostile';
  const shot=missile?this.fx.spawn('bolt',start,v,5,10,0xffed9f,1.2):this.fx.tracer(start,v,hostile);
  this.shots.push({shot,type,enemy,smoke:0});
 }
 weapons(dt,input){
  this.gun-=dt;this.cool=Math.max(0,this.cool-dt);
  this.heat=Math.max(0,this.heat-dt*.23);
  if(this.heat<.26)this.jammed=false;
  const target=this.target;
  if((input.keys.has('Space')||input.tap)&&!this.jammed&&this.gun<=0){
   const gun=this.ports[this.barrel];this.barrel^=1;gun.lit=.056;
   gun.flash.visible=gun.core.visible=true;gun.flash.material.opacity=gun.core.material.opacity=1;
   const muzzle=gun.port.getWorldPosition(new V());
   const v=new V(0,0,-1040).applyQuaternion(this.player.quaternion).addScaledVector(this.forward,this.speed);
   this.shoot(muzzle,v,'cannon');this.burst++;
   this.sound.fx(1300,.19,.92);this.gun=.084;this.heat+=.055;
   if(this.heat>=1)this.jammed=true;
  }
  if(input.rocket&&!this.missiles)this.tell("EMPTY   •   FLY THROUGH CYAN RING",1.3);
  else if(input.rocket&&this.cool<=0){
   if(this.lock===1){
    const rail=this.rack.anchors[capacity-this.missiles].getWorldPosition(new V());
    this.rack.set(--this.missiles);
    this.shoot(rail,this.forward.clone().multiplyScalar(this.room?485+this.speed*.08:730),'missile',target);
    this.room?.send({kind:'launch',to:target.id});
    this.sound.fx(2400,.82,1.27);this.cool=1.15;
    if(!this.missiles)this.tell('EMPTY   •   FLY THROUGH CYAN RING',2.1);
   }else if(input.rocket)this.tell('HOLD TARGET IN SIGHT',1.1);
  }
  input.tap=input.rocket=false;
 }
 ballistics(dt){
  this.threat=0;
  for(let i=this.shots.length-1;i>=0;i--){
   const m=this.shots[i],{shot,enemy,type}=m,{mesh,v}=shot,p=shot.tip||mesh.position;
   if(shot.age>=shot.life){this.shots.splice(i,1);continue}
   const incoming=type==='incoming',guided=incoming||type==='missile';
   if(guided){
    const target=incoming?this:enemy;
    const range=p.distanceTo(target.p);
    if(!m.lure&&target.burnUntil>this.time&&target.decoys?.length&&range<1950){
     // Follow a burning particle, then retain its last position after it expires.
     m.ember=target.decoys.reduce((a,b)=>a.mesh.position.distanceToSquared(p)<b.mesh.position.distanceToSquared(p)?a:b);
     m.lure=m.ember.mesh.position.clone();
     if(incoming)this.tell('MISSILE DIVERTED',1.25);
    }
    if(m.ember&&m.ember.age<m.ember.life)m.lure.copy(m.ember.mesh.position);
    if(incoming&&!m.lure)this.threat=this.threat?Math.min(range,this.threat):range;
    const goal=m.lure||target.p.clone().addScaledVector(incoming?this.forward:target.v,incoming?this.speed*.12:this.room?.12:.042);
    const aim=goal.clone().sub(p).normalize();
    const thrust=incoming||this.room?510:820;
    v.lerp(aim.multiplyScalar(thrust),1-Math.exp(-(m.lure?15:10)*dt));
    mesh.quaternion.setFromUnitVectors(new V(0,0,1),v.clone().normalize());
    this.fx.spawn('smoke',p,new V(),.64,15,0xf5f2ec);
    this.fx.spawn('flash',p,new V(),.09,22,incoming?0xff3d12:0xff9334);
    if(m.lure&&(p.distanceTo(m.lure)<20||shot.age>4.8)){
     shot.age=shot.life;
     this.fx.spawn('flash',p,new V(),.32,56,0xffb553);
     this.shots.splice(i,1);continue;
    }
   }
   const hit=q=>{
    const path=shot.prev?p.clone().sub(shot.prev):v.clone().multiplyScalar(dt);
    const rel=q.clone().sub(p),t=clamp(rel.dot(path)/Math.max(path.lengthSq(),1e-9),-1,0);
    return rel.addScaledVector(path,-t).length();
   };
   if(p.y<=this.world.ground(p,true)||this.world.strike(p)){
    shot.age=shot.life;
    if(p.y<1){
     const impact=p.clone().setY(.1);
     if(v.y<-.1)impact.addScaledVector(v,Math.max(-dt,Math.min(0,-p.y/v.y)));
     impact.y=.2;
     this.fx.spawn('spray',impact,new V(0,18,0),.73,enemy?19:6,0xf0ffff);
     if(enemy)this.world.splash(impact,this.time,v);
    }else this.fx.spawn('smoke',p,new V(0,35,0),.84,25,0xf5edda);
   }
   else if(m.lure||type==='missile'&&this.room){
    // The receiving peer resolves its own missile, including late countermeasures.
    if(!m.lure&&hit(enemy.p)<34)shot.age=shot.life;
   }else if(incoming){
    if(hit(this.p)<25){
     shot.age=shot.life;this.threat=0;this.flash=.54;
     this.health=Math.max(0,this.health-m.damage);
     this.sound.fx(500,.8,1.7);if(!this.health)this.end('Shot down');
    }
   }else if(type==='hostile'){
    if(hit(this.p)<27){
     shot.age=shot.life;this.flash=.45;this.health=Math.max(0,this.health-14);
     this.sound.fx(800,.46,1.6);if(!this.health)this.end('Shot down');
    }
   }else{
    for(const e of this.enemies)if(hit(e.p)<(enemy?37:22)){
     this.hit=.21;shot.age=shot.life;
     if(this.room){
      this.room.send({kind:'hit',to:e.id,damage:enemy?55:20});
      this.fx.spawn('flash',e.p,new V(),.12,48,0xffad54);break;
     }
     e.hp-=enemy?4:1;
     if(e.hp<=0)this.destroy(e,!!enemy);
     else{this.fx.spawn('flash',e.p,new V(),.2,72,0xffce78);this.sound.fx(280,.12,.6)}
     break;
    }
   }
   if(shot.age>=shot.life)this.shots.splice(i,1);
  }
 }
 network(dt){
  const room=this.room;
  for(const event of room.signals?.splice(0)||[]){
   const e=this.rivals.find(a=>a.id===event.id);
   if(!e?.jet.visible)continue;
   if(event.kind==='flare')this.dispense(e);
   if(event.kind==='launch'&&!this.free)this.launchThreat(e.p,e.v,true);
  }
  if(room.winner!==undefined&&!this.free&&room.winner===room.id&&!this.finish)this.end('Victory');
  if(room.damage&&!this.finish){
   this.health=Math.max(0,this.health-room.damage);room.damage=0;this.flash=.38;
   if(!this.health)this.end('Shot down');
  }
  if(this.time>=this.nextPacket&&!this.finish){
   this.nextPacket=this.time+.063;
   room.send({kind:'frame',data:[...this.p.toArray(),this.yaw,this.pitch,this.roll,this.speed,this.health,this.gate,this.burst,this.missiles]});
  }
  let best=null,weight=-Infinity;
  for(const e of this.rivals){
   if(room.dead.has(e.id)){
    if(e.jet.visible){e.hp=0;e.jet.visible=false;this.fx.boom(e.jet,e.v)}
    continue;
   }
   const state=room.states.get(e.id);
   if(!state)continue;
   const [x,y,z,yaw,pitch,bank,speed,hp,gate,burst,ammo]=state.data;
   e.rack.set(ammo);
   e.v.copy(dir(yaw,pitch)).multiplyScalar(speed);
   const goal=new V(x,y,z).addScaledVector(e.v,Math.min(.14,(performance.now()-state.at)*.001));
   e.p.lerp(goal,1-Math.exp(-dt*22));
   e.jet.rotation.set(pitch,-yaw,bank,'YXZ');e.exhaust(speed,this.time);
   e.hp=hp;e.gate=gate;e.range=e.p.distanceTo(this.p);
   if(burst!==e.lastBurst){
    e.ports[burst%2?0:1].lit=.055;
    this.fx.tracer(e.jet.getObjectByName('port'+(burst%2?-1:1)).getWorldPosition(new V()),dir(yaw,pitch).multiplyScalar(1040+speed),true);
    e.lastBurst=burst;
   }
   e.dot=e.p.clone().sub(this.p).normalize().dot(this.forward);
   const w=e.dot-e.range*.000089+(e===this.target?(this.tracking?3:.039):0);
   if(w>weight){best=e;weight=w}
  }
  if(!this.free){
   this.enemies=this.rivals.filter(e=>e.jet.visible);
   if(this.target!==best)this.lock=0;
   this.target=best;
   this.lock=best&&best.dot>.935&&best.range<2350?Math.min(1,this.lock+dt*2.24):0;
  }
 }
 tick(dt,input){
  if(this.waitPenalty>0){this.waitPenalty=Math.max(0,this.waitPenalty-dt);return}
  if(this.countdown>0){this.countdown=Math.max(0,this.countdown-dt);return}
  if(this.crash){
   const hit=this.crash;
   hit.age+=dt;
   const step=dt*(.48+.52*(1-Math.exp(-hit.age*1.45)));
   this.fx.tick(step);this.world.update(this.p,this.time+hit.age);
   if(hit.reset){
    if(hit.age>=.92){
     this.course.reset(this);
     if(this.room)this.waitPenalty=Math.max(0,2-hit.age);
    }
   }else this.delay-=dt;
   return;
  }
  this.time+=dt;this.flash=Math.max(0,this.flash-dt);this.hit=Math.max(0,this.hit-dt);this.timer-=dt;
  this.fx.tick(dt);
  for(const m of [this,...this.enemies])for(const gun of m.ports){
   const intensity=Math.min(1,gun.lit*28);
   gun.flash.material.opacity=intensity;gun.core.material.opacity=intensity;
   gun.flash.visible=gun.core.visible=intensity>0;
   gun.lit=Math.max(0,gun.lit-dt);
  }
  if(this.finish){this.delay-=dt;return}
  this.fly(dt,input);
  if(this.crash)return;
  this.follow(dt);
  if(this.room)this.network(dt);
  this.countermeasures(dt,input);
  if(this.racing&&!this.finish)this.course.step(this);
  if(this.free||this.finish)return;
  this.station.step(this);
  if(this.room){this.weapons(dt,input);this.ballistics(dt);return}
  if(this.interval>0){
   this.interval-=dt;
   if(this.interval<=0){
    if(this.wave===3){this.end('Mission complete');return}
    this.newWave();
   }
  }
  this.enemiesStep(dt);this.weapons(dt,input);this.ballistics(dt);
 }
 render(){
  const c=this.camera,portrait=c.aspect<1;
  const depth=portrait?Math.max(27,14/c.aspect):Math.max(20,31/c.aspect);
  const orbit=this.orbit,tilt=Math.min(1,orbit*1.6),t=this.time;
  const zoom=this.lens*(1-tilt*.77)+this.wide*5;
  const desired=(portrait?70:58)+zoom;
  if(Math.abs(c.fov-desired)>.002){c.fov=desired;c.updateProjectionMatrix()}
  const distance=depth*(1.-tilt*(portrait?.07:.12))*(1.+.1*orbit+.048*this.surge+this.wide*.92);
  const lift=distance*((portrait?.231:.328)+tilt*(.197-.23*orbit)+this.wide*.144);
  const lag=new T.Euler().setFromQuaternion(this.player.quaternion.clone().invert().multiply(this.boom),'YXZ');
  const sideLag=clamp(lag.y,-.31,.31)*(1-tilt);
  const upLag=clamp(-lag.x,-.17,.17)*(1-tilt);
  const arm=this.player.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-upLag,sideLag,lag.z,'YXZ')));
  const offset=new V(-Math.sin(orbit)*distance,lift,Math.cos(orbit)*distance).applyQuaternion(arm);
  c.position.copy(this.p).add(offset);
  c.position.y=Math.max(1.6,c.position.y);
  const shake=this.flash*.032+.0023*this.surge+.0012*Math.abs(this.rollRate);
  c.up.set(0,1,0).applyQuaternion(arm);
  c.lookAt(this.p.clone().addScaledVector(this.forward,1.45));
  c.rotateY(-sideLag*(portrait?.36:.69)+Math.cos(t*47)*shake);
  c.rotateX((1-tilt)*((portrait?.12:.19)-this.wide*.061+upLag*.22)+Math.sin(t*53)*shake);
  if(this.crash)this.impactView(c);
  this.world.weather?.(this.renderer,c,this.time);
  this.renderer.render(this.scene,c);
 }
}
