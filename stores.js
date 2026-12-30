import * as T from './three.lib.js';
import {batch} from './bay.js';
const V=T.Vector3;
export const capacity=6;
let round;
function missile(){
 if(round)return round.clone();
 const b=batch(true);
 for(const [from,to,r,color] of [[-1.58,-1.23,.104,0x344654],[-1.23,1.32,.158,0xe1e6e8],[-.93,-.79,.163,0xf1a730],[.72,.84,.163,0x393f47],[1.32,1.46,.15,0x263341]]){
  b.beam([0,0,from],[0,0,to],r,color);
 }
 for(const d of [-1,1]){
  b.beam([0,0,.94],[d*.28,0,1.37],.085,0x616e77);
  b.beam([0,0,.94],[0,d*.28,1.37],.085,0x616e77);
  b.beam([0,0,-.78],[d*.18,0,-.52],.055,0x787f83);
 }
 round=b.bake(new T.MeshStandardMaterial({vertexColors:true,metalness:.39,roughness:.43,side:T.DoubleSide}));
 return round.clone();
}
// The bay launch points remain hidden inside the Raptor. Use the same
// local anchor to attach each external store and start its projectile.
export function mount(jet){
 const model=jet.userData.model,scale=new V(...jet.userData.scale);
 const rack=model===1?[[.45,-.96,.36],[.8,-.98,.56],[1.51,-.98,-.18]]:
  model===0?[[7.26,.015,1.98],[4.64,-.61,1.63],[3.47,-.68,1.21]]:
            [[7.04,.012,3.41],[4.46,-.59,2.23],[3.32,-.71,1.5]];
 const anchors=[];
 for(const [x,y,z] of rack)for(const side of [-1,1]){
  const node=model===1?new T.Group():missile();
  node.position.set(side*x,y,z).multiply(scale);
  if(model!==1&&y<0){
   const b=batch(true);
   b.block(node.position.x,node.position.y,node.position.z,.105,-node.position.y,1.3,0x596775);
   jet.add(b.bake(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})));
  }
  jet.add(node);anchors.push(node);
 }
 return {anchors,set(n){anchors.forEach((a,i)=>a.visible=i>=capacity-n)}};
}

const radius=185,spacing=4000;
export function rearm(scene,world){
 // The cyan halo faces the approach. The volume itself is spherical so
 // it accepts a pass from any direction, including a vertical dive.
 const g=batch(true),N=96;
 const point=(i,r)=>[Math.cos(2*Math.PI*i/N)*r,Math.sin(2*Math.PI*i/N)*r,0];
 for(let i=0;i<N;i++){
  if(i%24<21)g.beam(point(i,radius),point(i+1,radius),4,0x58faff);
  if(i%4===0)g.beam(point(i,191),point(i,i%24?198:211),i%24?2.8:7,0xd5ffff);
  if(i%24<12)g.beam(point(i,175),point(i+1,175),1.7,0x40bdf8);
 }
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.91,side:T.DoubleSide,depthWrite:false});
 const beacon=g.bake(mat);scene.add(beacon);beacon.visible=false;
 const p=beacon.position,sample=new V();
 let lastX,lastZ,inside=false;
 function reset(){lastX=lastZ=undefined;inside=false;beacon.visible=false}
 function step(game){
  const pos=game.p;
  // A fixed grid repeats with the 36 km terrain. Resolve the nearest
  // station independently of flight direction, without following the jet.
  const x=spacing*Math.round(pos.x/spacing),z=spacing*Math.round((pos.z+2600)/spacing)-2600;
  if(x!==lastX||z!==lastZ){
   lastX=x;lastZ=z;inside=false;
   let altitude=825;
   for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++)
    altitude=Math.max(altitude,world.ground(sample.set(x+100*i,0,z+100*k))+365);
   p.set(x,Math.ceil(altitude/25)*25,z);
  }
  const d=pos.distanceTo(p);
  if(d<radius&&!inside&&game.missiles<capacity){
   game.missiles=capacity;game.rack.set(capacity);game.cool=0;
   game.tell('REARMED   •   6 / 6',2);game.sound.fx(1250,.26,.45,true);
  }
  if(d<radius)inside=true;
  if(d>radius+30)inside=false;
  beacon.visible=game.missiles<capacity;
  if(beacon.visible){
   beacon.lookAt(pos);beacon.rotateZ(game.time*.23);
   mat.opacity=.8+.16*Math.sin(4*game.time);
  }
 }
 return {point:p,step,reset};
}
