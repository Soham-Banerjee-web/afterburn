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
 if(map===1){
  for(let i=0;i<46;i++){
   const s=i%2?1:-1;
   const z=i<16?-1070-Math.floor(i/2)*866+rand()*235:rand()*14300-7400;
   const x=s*((i<16?740:1850)+rand()*(i<16?1190:5500));
   const y=550+rand()*1290,R=135+rand()*332,H=R*(1.16+rand());
   floaters.push({x,z,y,R,H});
   const n=low?10:16;
   const phase=rand()*6.28;
   const ring=(k,a,r)=>Array.from({length:n},(_,j)=>{
    const ang=2*Math.PI*j/n;
    const rad=R*r*(1+Math.sin(ang*4+phase)*.092+Math.cos(ang*7+k)*.082);
    return new V(x+rad*Math.cos(ang),y+a*H+R*.05*Math.cos(3*ang+k),z+rad*Math.sin(ang));
   });
   const layers=[[0,.11],[-.12,.38],[-.32,.61],[-.42,.59],[-.44,.74],[-.72,.84],[-.88,1],[-.98,.97],[-1,.84],[-1.06,0]];
   let prev=ring(0,-1,.025);
   layers.forEach(([a,r],k)=>{
    const next=ring(k,-1-a,r);
    for(let j=0;j<n;j++){
     const m=(j+1)%n;
     const c=k===7?0x3ef2ea:k>7?0x227f8f:[0x49346e,0x69488f,0x263a57,0x355383][(j+k)%4];
     face(prev[j],prev[m],next[m],next[j],c);
    }
    prev=next;
   });
   for(let j=0;j<13;j++){
    const a=rand()*6.283,u=x+R*.82*Math.cos(a),v=z+R*.82*Math.sin(a);
    const h=R*(.22+rand()*.74);
    beam([u,y-H*.095,v],[u-26,y-h,v+18],2+rand()*4,j%4===0?0x47f7ee:0x3e3177);
    if(j%4===0){
     beam([u,y,v],[u+12,y+h*.42,v],7,0x2d2251);
     for(let m=0;m<5;m++)beam([u+12,y+h*.42,v],[u+12+46*Math.cos(m*1.257),y+h*.49,v+46*Math.sin(m*1.257)],11,0xff77dc);
    }
   }
  }
 }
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
   shapes.push([x,z,56,318,40],[x+34,z,22,43,95]);
  }
 }
 if(map===3){
  for(let i=0;i<38;i++){
   const x=(i%2?1:-1)*(590+rand()*423),z=1100-i*215,h=70+rand()*355;
   const r=50+rand()*100;
   block(x,-6,z,r*1.35,h,r*1.7,0x465550,0,0,.72,.72);
   block(x,h-22,z,r*1.06,30,r*1.28,0x437a37,0,0,.94,.64);
   shapes.push([x,z,r*.52,r*.63,h+8]);
   for(let n=0;n<12;n++){
    const X=x+rand()*r*.71-r*.355,Z=z+rand()*r-r*.5;
    const H=h+14+rand()*41;
    beam([X,h,Z],[X+5,H,Z],3,0x654632);
    for(let k=0;k<6;k++){
     const a=k*1.047+rand()*.35;
     face(new V(X+5,H,Z),new V(X+Math.cos(a-.3)*21,H+6,Z+Math.sin(a-.3)*21),new V(X+Math.cos(a)*38,H-8,Z+Math.sin(a)*38),new V(X+Math.cos(a+.3)*21,H+7,Z+Math.sin(a+.3)*21),k%2?0x81b247:0x3e8a41);
    }
   }
  }
 }
 const mesh=group.bake(mat);archipelago.add(mesh);
 const mirror=new T.Scene(),proxy=new T.Mesh(mesh.geometry,mat);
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
 return {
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
