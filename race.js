import * as T from './three.lib.js';
import {batch} from './bay.js';
const route=[
 [0,295,-850], [0,295,-1810],[-148,381,-2640],[91,264,-3450],
 [0,295,-4380],[176,427,-5260],[-83,311,-6120],[-186,219,-7010],[115,352,-7960]
];
export function circuit(scene,map){
 const group=new T.Group();scene.add(group);group.visible=false;
 const path=route.map(([x,y,z],i)=>{
  if(map===1)y+=Math.sin(i*1.25)*99+114;
  if(map===2){y-=109;x=-x*1.39}
  if(map===3)y+=Math.sin(i*1.73)*64-51;
  return new T.Vector3(x,y,z);
 });
 const rings=path.map((point,index)=>{
  const g=batch(true),N=52,r=index<2?154:127;
  const pt=(i,d=0)=>[Math.cos(i*Math.PI*2/N)*(r+d),Math.sin(i*Math.PI*2/N)*(r+d),0];
  for(let i=0;i<N;i++){
   g.beam(pt(i),pt(i+1),9,0xffb048);
   g.beam(pt(i,8),pt(i+1,8),6,0x293950);
   if(i%13===0)g.beam(pt(i,12),pt(i,37),15,0xfffbcc);
  }
  const mesh=g.bake(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.position.copy(point);group.add(mesh);return {mesh,r};
 });
 let last=0;
 const show=i=>rings.forEach(({mesh},j)=>{mesh.visible=j>=i&&j<i+3});
 function reset(g){
  const p=path[g.gate],prev=path[g.gate-1];
  const z=prev?prev.z-82:0;
  g.p.set(prev?.x||0,prev?.y||295,z);
  const delta=p.clone().sub(g.p);
  g.pitch=0;g.yaw=Math.atan2(delta.x,-delta.z);g.roll=g.camRoll=0;g.speed=185;
  g.penalty+=2;if(g.room)g.waitPenalty=2;g.tell('CHECKPOINT RESET   +2 S',1.1);last=z;
  g.fx.reset();g.resetMotion();
 }
 return {path,group,reset,
  start(enabled){
   group.visible=enabled;last=0;show(0);
  },
  step(g){
   const p=path[g.gate];if(!p)return;
   const d=g.p.distanceTo(p);
   if(last>p.z&&g.p.z<=p.z){
    if(Math.hypot(g.p.x-p.x,g.p.y-p.y)<rings[g.gate].r-4){
     g.gate++;show(g.gate);g.sound.fx(670+g.gate*45,.16,.29,true);
     if(g.gate===path.length){
      if(g.room)g.room.send({kind:'finish'});
      else g.end('Course complete');
     }
    }else return reset(g);
   }else if(d>1750||g.p.z<p.z-10)return reset(g);
   last=g.p.z;
  }
 };
}
