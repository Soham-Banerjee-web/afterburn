import {types} from './airframe.js';
import {highlands,rockMaterial} from './ecology.js';
import * as T from './three.lib.js';
import {batch} from './bay.js';
import {fleet} from './fleet.js';
const V=T.Vector3;
export const zones=['Vesper Bay','Lumen Reach','Pelagic Strait','Verdant Rift'];
export const planes=types.map(a=>a.name);
// Landmarks outside the city share its planar reflection pass.
export function region(scene,gpu,low,uniforms,map){
 const archipelago=new T.Group(),rotors=[],shapes=[],floaters=[];
 scene.add(archipelago);
 let seed=1234+map;
 const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:6});
 const group=batch(true),{beam,face,block}=group;
 const spray=(map===1||map===3)?highlands(archipelago,group,uniforms,gpu,low,map,floaters,shapes,rand):null;
 if(map===2)rotors.push(...fleet(archipelago,group,mat,shapes,low,rand));
 const mesh=group.bake(gpu&&map!==2?rockMaterial(uniforms.tex.value):mat);mesh.receiveShadow=true;archipelago.add(mesh);
 const mirror=new T.Scene(),proxy=new T.Mesh(mesh.geometry,mat);mirror.add(new T.HemisphereLight(0xffecd3,0x456582,2.3));
 proxy.scale.y=-1;mirror.add(proxy);
 const blades=rotors.map(m=>{const copy=m.clone();proxy.add(copy);return copy});
 const target=gpu?new T.WebGLRenderTarget(low?280:480,low?158:270):null;
 if(gpu)uniforms.harbor={value:target.texture};
 // Index static obstacles in local coordinates so wrapping needs no rebuild.
 const grid=new Map(),cell=x=>Math.floor(x/256),empty=[];
 for(const shape of shapes){
  const [x,z,w,d]=shape;
  for(let i=cell(x-w);i<=cell(x+w);i++)for(let j=cell(z-d);j<=cell(z+d);j++){
   const key=i*512+j;
   if(!grid.has(key))grid.set(key,[]);
   grid.get(key).push(shape);
  }
 }
 function elevation(p,collision){
  const x=p.x-archipelago.position.x,z=p.z-archipelago.position.z;
  let h=0;
  const nearby=grid.get(cell(x)*512+cell(z))||empty;
  for(const [a,b,w,d,y] of nearby)if(Math.abs(x-a)<w&&Math.abs(z-b)<d)h=Math.max(h,y);
  if(collision)for(const m of rotors){
   const dx=x-m.position.x,dz=z-m.position.z,dy=p.y-m.position.y;
   if(Math.abs(dx)>130||Math.abs(dz)>35||Math.abs(dy)>130)continue;
   const ca=Math.cos(m.rotation.y),sa=Math.sin(m.rotation.y);
   const rx=ca*dx-sa*dz,rz=sa*dx+ca*dz,r=Math.hypot(rx,dy);
   if(Math.abs(rz-5*(r/124)**2)>7||r>127)continue;
   const phi=Math.atan2(dy,rx)-m.rotation.z;
   const delta=Math.atan2(Math.sin(3*phi),Math.cos(3*phi))/3;
   if(r<10||Math.abs(r*Math.sin(delta))<9-r*.038)h=Math.max(h,p.y+3);
  }
  for(const rock of floaters){
   const rel=(rock.y-p.y)/rock.H;
   if(collision&&(rel>1||rel<-.06))continue;
   const r=rock.R*(collision?Math.sqrt(Math.max(0,1-rel)):.97);
   if((rock.x-x)**2+(rock.z-z)**2<r*r)h=Math.max(h,rock.y+.06*rock.H);
  }
  return h;
 }
 return {spray,mirror,
  update(p,t){
   archipelago.position.set(Math.round(p.x/36000)*36000,0,Math.round(p.z/36000)*36000);
   rotors.forEach((m,i)=>{
    m.rotation.z=t*(.54+i%4*.04)+i*2;
    blades[i].rotation.z=m.rotation.z;
   });
  },
  height:p=>elevation(p,false),strike(p){const h=elevation(p,true);return h>0&&p.y<h+3},
  reflect(renderer,camera){
   proxy.position.copy(archipelago.position);
   renderer.setRenderTarget(target);renderer.render(mirror,camera);renderer.setRenderTarget(null);
  }
 };
}
