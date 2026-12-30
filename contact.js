import * as T from './three.lib.js';
const V=T.Vector3;
// The bundled renderer exports geometries but omits Box3.
const unit=new T.BoxGeometry();unit.computeBoundingBox();
const B=unit.boundingBox.constructor;unit.dispose();
const trees=new WeakMap();
// Batches keep adjacent faces together. Cache their bounds by index buffer:
// all turbines share a tree, and each terrain LOD has its own.
function bounds(g){
 const index=g.index;
 if(trees.has(index))return trees.get(index);
 const pos=g.attributes.position,p=new V();
 function build(start,end){
  const box=new B();
  if(end-start<=72){
   for(let i=start;i<end;i++)box.expandByPoint(p.fromBufferAttribute(pos,index.getX(i)));
   return {box,start,end};
  }
  const mid=3*Math.floor((start+end)/6);
  const a=build(start,mid),b=build(mid,end);
  return {box:box.union(a.box).union(b.box),a,b};
 }
 const tree=build(0,index.count);
 trees.set(index,tree);return tree;
}
// Use the airframe itself to fit a set of small local boxes. Partitioning
// by span and station leaves air between the wings, fins and stabilisers.
function hull(jet){
 const cells=new Map(),p=new V();
 for(const mesh of jet.children.slice(0,2)){
  const g=mesh.geometry,pos=g.attributes.position;
  const count=g.index?.count??pos.count;
  for(let i=0;i<count;i+=3){
   const box=new B();
   for(let k=i;k<i+3;k++)box.expandByPoint(p.fromBufferAttribute(pos,g.index?g.index.getX(k):k));
   box.getCenter(p);
   const key=Math.floor(p.x)*10000+Math.floor(p.y)*100+Math.floor(p.z);
   if(!cells.has(key))cells.set(key,new B());
   cells.get(key).union(box);
  }
 }
 return Array.from(cells.values(),box=>({box:box.expandByScalar(.1),swept:new B()}));
}
export function collisionTest(scene,jet){
 const solids=[],parts=hull(jet);
 scene.traverse(m=>{
  if(m.isMesh&&m.geometry.index&&(m.userData.bay||m.userData.land))solids.push(m);
 });
 const tri={a:new V(),b:new V(),c:new V()},inv=new T.Matrix4(),transform=new T.Matrix4();
 const local=new V(),centre=new V(),shift=new V(),quaternion=new T.Quaternion(),area=new B(),face=new B();
 let pos,idx,radius;
 function visit(node){
  if(node.box.distanceToPoint(local)>radius)return false;
  if(node.a)return visit(node.a)||visit(node.b);
  for(let i=node.start;i<node.end;i+=3){
   tri.a.fromBufferAttribute(pos,idx.getX(i)).applyMatrix4(transform);
   tri.b.fromBufferAttribute(pos,idx.getX(i+1)).applyMatrix4(transform);
   tri.c.fromBufferAttribute(pos,idx.getX(i+2)).applyMatrix4(transform);
   face.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
   if(!area.intersectsBox(face))continue;
   for(const {swept} of parts)if(swept.intersectsBox(face)&&swept.intersectsTriangle(tri))return true;
  }
  return false;
 }
 return function contact(from,to,q,previous=q){
  // Sweep the entire distance, including frames longer than a cable is wide.
  // Bound the short arc through which a wing rotates during the step.
  centre.lerpVectors(from,to,.5);
  quaternion.copy(q).invert();
  shift.subVectors(from,to).applyQuaternion(quaternion).multiplyScalar(.5);
  const pad=11*previous.angleTo(q);
  shift.set(Math.abs(shift.x)+pad,Math.abs(shift.y)+pad,Math.abs(shift.z)+pad);
  radius=12+shift.length();
  let ready=false;
  for(const m of solids){
   if(!m.visible||!m.parent.visible)continue;
   m.updateWorldMatrix(true,false);
   local.copy(centre).applyMatrix4(inv.copy(m.matrixWorld).invert());
   const g=m.geometry;
   if(!g.boundingBox)g.computeBoundingBox();
   if(g.boundingBox.distanceToPoint(local)>radius)continue;
   if(!ready){
    area.makeEmpty();
    for(const {swept,box} of parts)area.union(swept.copy(box).expandByVector(shift));
    ready=true;
   }
   transform.makeRotationFromQuaternion(quaternion);
   transform.setPosition(local.copy(centre).negate().applyQuaternion(quaternion)).multiply(m.matrixWorld);
   local.copy(centre).applyMatrix4(inv);
   pos=g.attributes.position;idx=g.index;
   if(visit(bounds(g)))return true;
  }
  return false;
 };
}
