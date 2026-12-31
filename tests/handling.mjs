import assert from 'node:assert/strict';
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},createImageData:()=>({data:new Uint8Array(131072)}),putImageData(){}})})};
const {Flight}=await import('../flight.js');
const dt=1/60;
const fresh=()=>({x:0,y:0,keys:new Set()});
const make=(map=0,jet=0)=>new Flight({getContext:k=>k==='2d'?{}:null},{fx(){}},true,map,jet);
const {Vector3:V, Quaternion:Q}=await import('../three.lib.js');
const g=make();
g.start(true);
g.contact=()=>false;
g.world={ground:()=>0,update(){}};
g.renderer={render(){}};
g.camera.aspect=1.7;
function reset(){
 Object.assign(g,{pitch:0,roll:0,yaw:0,camYaw:0,camPitch:0,camRoll:0,pitchRate:0,rollRate:0,wide:0,orbit:0});
 g.p.set(0,2500,0);g.boom?.identity();
}
for(const hz of [30,60,120]){
 function run(seconds,input=fresh()){
  for(let i=0;i<Math.round(seconds*hz);i++){
   const prev=g.boom?.clone();
   g.fly(1/hz,input);g.follow(1/hz);
   if(prev)assert.ok(prev.angleTo(g.boom)<.23,'camera continuity');
  }
 }
 for(const sign of [-1,1]){
  reset();
  const key=fresh();key.keys.add(sign>0?'KeyD':'KeyA');
  run(Math.PI/1.31+.073,key);run(1.2);
  assert.ok(Math.abs(g.roll)>3.10);
  const held=g.roll;
  run(.5);g.render();
  assert.equal(held,g.roll);
  assert.ok(g.camera.up.y<-.998);
  assert.ok(Math.cos(g.camRoll-g.roll)>.99999);
  const entry=g.player.quaternion.clone();
  run(4.46,{...fresh(),stunt:'loop'});
  assert.ok(entry.angleTo(g.player.quaternion)<.005);
  for(const direction of [1,-1]){
   const up=new V(0,1,0).applyQuaternion(g.player.quaternion);
   const delta=g.forward.clone().negate();
   run(.25,{...fresh(),y:direction});run(.4);
   assert.ok(delta.add(g.forward).dot(up)*direction>.08,'local pitch after inverted loop');
  }
  run(1.1,key);run(1);
  assert.ok(Math.cos(g.camRoll-g.roll)>.99999);
  reset();run(.1,key);run(.6);
  assert.ok(Math.abs(g.roll)<.085);
  reset();run(1,{...fresh(),x:.5*sign,y:.5});run(.5);
  assert.ok(Math.abs(g.roll)<.32&&g.pitch>0&&g.pitch<.15);
  reset();run(.1,{...fresh(),keys:key.keys,stunt:'roll'});run(3.7);
  assert.ok(Math.cos(g.camRoll)>.9999);
 }
 reset();
 const pitchKey=fresh();pitchKey.keys.add("KeyW");
 run(2*Math.PI/.60+.053,pitchKey);run(1);
 assert.ok(g.player.quaternion.angleTo(new Q())<.025,"manual full pitch rotation");
 console.log(hz,'Hz passed');
}
