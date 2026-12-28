import {highlands,rockMaterial} from './ecology.js';
import * as T from './three.lib.js';
import {batch} from './bay.js';
const V=T.Vector3;
export const zones=['Vesper Bay','Lumen Reach','Pelagic Strait','Verdant Rift'];
export const planes=['Kestrel','Spectre','Valkyrie'];
// Landmarks outside the city share its planar reflection pass.
export function region(scene,gpu,low,uniforms,map){
 const archipelago=new T.Group(),rotors=[],shapes=[],floaters=[];
 scene.add(archipelago);
 let seed=1234+map;
 const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:6});
 const group=batch(true),{beam,face,block}=group;
 const spray=(map===1||map===3)?highlands(archipelago,group,uniforms,gpu,low,map,floaters,shapes,rand):null;
 if(map===2){
  for(const s of [-1,1])for(let j=0;j<17;j++){
   const x=s*(570+(j%3)*374),z=900-j*589;
   const y=209+rand()*75;
   shapes.push([x,z,13,13,y]);
   block(x,-1,z,39,17,39,0xffab35,0,0,.93,.8);
   block(x,16,z,18,y-16,18,0xe9edf4,0,0,.5,.78);
   block(x,y-6,z,17,14,33,0xffffff);
   const b=batch(true);
   for(let j=0;j<3;j++){
    const a=j*Math.PI*2/3;
    const vec=r=>[Math.cos(a)*r,Math.sin(a)*r,0];
    b.beam(vec(0),vec(109),7,0xf4faff);
    b.beam(vec(109),vec(123),6,0xff562a);
   }
   const rotor=b.bake(mat);rotor.position.set(x,y,18+z);archipelago.add(rotor);rotors.push(rotor);
  }
  for(const [x,z] of [[-360,-1690],[425,-4350],[-531,2235]]){
   block(x,0,z,82,34,478,0x3d5262,0,0,1.32,.53);
   block(x,34,z,112,6,637,0x5d7382);
   block(x+34,39,z,33,48,81,0x8d9ba3);
   block(x+34,86,z,42,8,86,0x224768);
   block(x+35,91,z,6,43,6,0xc1c3c9);
   for(let j=-6;j<=6;j++)block(x-12,40,z+44*j,3,1,25,0xffffff);
   for(let s of [-1,1])block(x+32*s-12,40,z,2,1,635,0xffb04a);
   // Deck markings, blast deflectors, service equipment and deck-edge beacons.
   for(const side of [-1,1]){
    for(let j=-15;j<=15;j++){
     block(x+side*53,40,z+j*20,1.8,1.8,4,0xffcb64);
     if(j%3===0)block(x+side*53,31,z+j*20,8,5,14,0x344257);
    }
    for(let j=-3;j<=3;j++){
     const fz=z+196+j*19,fx=x+side*38;
     block(fx,40,fz,3,3,17,0x9faeb8,0,0,.82,.5);
     block(fx,42,fz+2,14,1,5,0x778698,0,0,.38,.75);
     block(fx,43,fz+6,1.5,3,2,0x384959);
    }
    beam([x+side*26,40.45,z-303],[x+side*26-17,40.45,z+130],1.4,0xdadcc9);
    for(let j=0;j<4;j++)block(x+side*8,40,z-233+j*4,12,.42,1.6,0xfff6cf);
    for(let j=0;j<5;j++)block(x+side*17,40.3,z+115+5*j,3.1,.38,2.8,0xe09443);
   }
   for(let t=0;t<6;t++){
    block(x+36,51+t*6,z,35,1.3,83,0x202e3d);
    block(x+28+t*3,90,z-13+t*6,1,19+t*4,1,0xb3bac1);
   }
   block(x+35,119,z,24,1,7,0x8ca0ad);
   shapes.push([x,z,56,318,40],[x+34,z,22,43,95]);
  }
 }
 const mesh=group.bake(gpu&&map!==2?rockMaterial(uniforms.tex.value):mat);mesh.receiveShadow=true;archipelago.add(mesh);
 const mirror=new T.Scene(),proxy=new T.Mesh(mesh.geometry,mat);mirror.add(new T.HemisphereLight(0xffecd3,0x456582,2.3));
 proxy.scale.y=-1;mirror.add(proxy);
 const target=gpu?new T.WebGLRenderTarget(low?280:480,low?158:270):null;
 if(gpu)uniforms.harbor={value:target.texture};
 function elevation(p,collision){
  const x=p.x-archipelago.position.x,z=p.z-archipelago.position.z;
  let h=0;
  for(const [a,b,w,d,y] of shapes)if(Math.abs(x-a)<w&&Math.abs(z-b)<d)h=Math.max(h,y);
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
   rotors.forEach((m,i)=>m.rotation.z=t*(.54+i%4*.04)+i*2);
  },
  height:p=>elevation(p,false),strike:p=>p.y<elevation(p,true)+3&&elevation(p,true)>0,
  reflect(renderer,camera){
   proxy.position.copy(archipelago.position);
   renderer.setRenderTarget(target);renderer.render(mirror,camera);renderer.setRenderTarget(null);
  }
 };
}
