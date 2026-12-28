// A compact depth-buffered renderer for devices without WebGL 2.
// Projects the same meshes, camera, trails and effects as the GPU renderer.
import {Vector3} from './three.lib.js';
const color=(r,g,b)=>0xff000000 | (Math.min(255,b)<<16) | (Math.min(255,g)<<8) | Math.min(255,r);
const sun=new Vector3(.49,.276,-.93).normalize();
const rgb=x=>Math.sqrt(Math.max(0,x))*255;
export class SoftwareRenderer{
 constructor(canvas){
  this.ctx=canvas.getContext('2d',{alpha:false});
  if(!this.ctx)throw Error('Canvas unavailable');
  this.canvas=canvas;
  this.cache=new WeakMap();
 }
 setPixelRatio(scale){this.ratio=scale}
 setSize(w,h){
  const scale=Math.min(this.ratio,Math.sqrt(480000/(w*h)));
  this.w=this.canvas.width=Math.max(1,Math.round(w*scale));
  this.h=this.canvas.height=Math.max(1,Math.round(h*scale));
  this.frame=this.ctx.createImageData(this.w,this.h);
  this.pix=new Uint32Array(this.frame.data.buffer);
  this.depth=new Float32Array(this.pix.length);
 }
 background(camera){
  const {w,h,f,pix}=this,e=camera.matrixWorld.elements;
  const sunDir=sun.clone().transformDirection(camera.matrixWorldInverse);
  const sx=w/2-f*sunDir.x/sunDir.z,sy=h/2+f*sunDir.y/sunDir.z;
  const time=performance.now()*.001;
  for(let y=0,i=0;y<h;y++){
   const dy=(h/2-y)/f;
   let rayY=-e[9]+e[5]*dy-e[1]*w/(2*f);
   const delta=e[1]/f;
   const glareY=(y-sy)*(y-sy)/(f*f);
   for(let x=0;x<w;x++,i++,rayY+=delta){
    const dx=(x-sx)/f;
    const glow=sunDir.z<-.25?1/(1+35*(glareY+dx*dx)):0;
    if(rayY>=0){
     const a=1/(1+rayY*5),b=glow*glow;
     pix[i]=color(26+166*a+171*glow+169*b,74+143*a+65*glow+124*b,129+103*a+12*glow+87*b);
    }else{
     const a=1/(1-rayY*6);
     const streak=(Math.sin(215*rayY+time+dx*5)+Math.sin(748*rayY+dx*49+Math.sin(dx*153+rayY*71)-time))*.5;
     const spec=sunDir.z<-.25?1/(1+88*dx*dx+65*(rayY+.25)**2):0;
     const glint=spec*(146+125*streak);
     pix[i]=color(5+176*a*a+glint+6*streak,44+158*a*a+glint*.74+9*streak,66+156*a*a+glint*.43+11*streak);
    }
   }
  }
 }
 // Barycentric rasterization with reciprocal depth, double-sided triangles.
 triangle(p,a,b,c,col){
  const x0=p[a],y0=p[a+1],x1=p[b],y1=p[b+1],x2=p[c],y2=p[c+1];
  const {w,h,depth,pix}=this;
  const l=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),r=Math.min(w-1,Math.max(x0,x1,x2));
  const t=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),bot=Math.min(h-1,Math.max(y0,y1,y2));
  if(r<l||bot<t)return;
  const det=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
  if(Math.abs(det)<.001)return;
  const ux=(y1-y2)/det,uy=(x2-x1)/det,vx=(y2-y0)/det,vy=(x0-x2)/det;
  const dz1=p[a+2]-p[c+2],dz2=p[b+2]-p[c+2],z0=p[c+2];
  for(let y=t;y<=bot;y++){
   let u=ux*(l-x2)+uy*(y-y2),v=vx*(l-x2)+vy*(y-y2);
   for(let x=l,i=y*w+l;x<=r;x++,i++,u+=ux,v+=vx){
    if(u<-.00001||v<-.00001||u+v>1.00001)continue;
    const d=z0+dz1*u+dz2*v;
    if(d>=depth[i]){depth[i]=d;pix[i]=col}
   }
  }
 }
 mesh(obj,cam){
  const geo=obj.geometry,pos=geo.attributes.position,arr=pos.array;
  const terrain=geo.type==='PlaneGeometry',aircraft=!terrain&&geo.attributes.color;
  const m=obj.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse,obj.matrixWorld).elements;
  const dist=-m[14],radius=obj.userData.bay?12000:terrain?Math.hypot(geo.parameters.width,geo.parameters.height)*.55:35;
  if(dist<-radius||Math.abs(m[12])>dist*this.w/(2*this.f)+2*radius||Math.abs(m[13])>dist*this.h/(2*this.f)+2*radius)return;
  const attr=geo.attributes.color?.array,indices=geo.index?.array;
  let data=this.cache.get(geo);
  if(!data){
   data={p:new Float32Array(arr.length),colors:attr?Float32Array.from(attr,rgb):null};
   this.cache.set(geo,data);
  }
  const {p,colors}=data;
  const N=terrain?geo.parameters.widthSegments:0;
  const stride=terrain?(dist>7200?6:dist>1900?3:2):1;
  for(let i=0;i<arr.length;i+=stride*3){
   if(terrain&&Math.floor(i/3/(N+1))%stride)continue;
   const x=arr[i],y=terrain?Math.max(0,arr[i+1]):arr[i+1],z=arr[i+2];
   const depth=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
   const inv=1/Math.max(1,depth);
   p[i]=this.w*.5+(m[0]*x+m[4]*y+m[8]*z+m[12])*this.f*inv;
   p[i+1]=this.h*.5-(m[1]*x+m[5]*y+m[9]*z+m[13])*this.f*inv;
   p[i+2]=depth<=0?-1:inv;
  }
  const normal=geo.attributes.normal.array;
  const localSun=terrain?sun:sun.clone().applyQuaternion(obj.parent.quaternion.clone().invert());
  const face=(a,b,c)=>{
   if(p[a+2]<0||p[b+2]<0||p[c+2]<0)return;
   let col=0xff282527;
   if(terrain){
    if(arr[a+1]<=0&&arr[b+1]<=0&&arr[c+1]<=0)return;
    const d=3/(p[a+2]+p[b+2]+p[c+2]),fog=Math.min(.98,d*d/(d*d+4.9e7));
    const light=.62+Math.max(0,normal[a]*sun.x+normal[a+1]*sun.y+normal[a+2]*sun.z)*.76;
    const l=light*(1-fog)/3;
    const shore=Math.max(arr[a+1],arr[b+1],arr[c+1])<35;
    col=shore?color(82+fog*102,132+fog*72,142+fog*81):color((colors[a]+colors[b]+colors[c])*l+184*fog,(colors[a+1]+colors[b+1]+colors[c+1])*l+204*fog,(colors[a+2]+colors[b+2]+colors[c+2])*l+223*fog);
   }else if(aircraft){
    const light=.66+.61*Math.abs(normal[a]*localSun.x+normal[a+1]*localSun.y+normal[a+2]*localSun.z);
    col=color(colors[a]*light*1.05,colors[a+1]*light,colors[a+2]*light);
    if(obj.userData.bay){
     const fog=Math.min(.88,2/(p[a+2]+p[b+2]+p[c+2])/6200);
     col=color(colors[a]*light*(1-fog)+168*fog,colors[a+1]*light*(1-fog)+129*fog,colors[a+2]*light*(1-fog)+192*fog);
    }
   }
   this.triangle(p,a,b,c,col);
  };
  if(terrain){
   const step=stride*3,row=step*(N+1);
   for(let j=0;j<N;j+=stride)for(let i=0;i<N;i+=stride){
    const k=3*(j*(N+1)+i);face(k,k+row,k+step);face(k+row,k+row+step,k+step);
   }
  }else if(indices){
   for(let i=0;i<indices.length;i+=3)face(3*indices[i],3*indices[i+1],3*indices[i+2]);
  }else for(let i=0;i<arr.length;i+=9)face(i,i+3,i+6);
 }
 overlay(o,cam){
  const {ctx,w,h,f}=this,mat=o.material;
  const point=v=>{
   v.applyMatrix4(cam.matrixWorldInverse);
   return [w/2-f*v.x/v.z,h/2+f*v.y/v.z,-v.z];
  };
  const stroke=(a,b,c,s)=>{
   if(a[2]<.6||b[2]<.6)return;
   ctx.strokeStyle=c;ctx.lineWidth=s;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
  };
  if(o.isLine){
   const pos=o.geometry.attributes.position;
   let prev=null;
   for(let i=0;i<o.geometry.drawRange.count;i++){
    const next=point(new Vector3().fromBufferAttribute(pos,i));
    if(prev)stroke(prev,next,'rgba(225,246,255,'+mat.opacity*(1-i/28)+')',1.5);
    prev=next;
   }
   return;
  }
  const center=point(new Vector3().setFromMatrixPosition(o.matrixWorld)),[x,y,d]=center;
  if(d<.6)return;
  const k=f/d,size=o.scale.x*k;
  if(o.isSprite){
   const cloud=mat.map?.image?.width===256;
   if(cloud){
    ctx.globalAlpha=mat.opacity*Math.min(.8,Math.max(0,(12000-d)/9000));
    const hh=o.scale.y*k;
    ctx.drawImage(mat.map.image,x-size/2,y-hh/2,size,hh);
    ctx.globalAlpha=1;return;
   }
   if(x>0&&y>0&&x<w&&y<h&&this.depth[(y|0)*w+(x|0)]>1.08/d)return;
   const r=Math.max(1.15,size*.5*(o.parent.isGroup?o.parent.parent.scale.x:1));
   const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
   const c='#'+mat.color.getHexString();
   gradient.addColorStop(0,c);gradient.addColorStop(.32,c+'aa');gradient.addColorStop(1,c+'00');
   ctx.globalCompositeOperation=mat.blending===2?'lighter':'source-over';
   ctx.globalAlpha=mat.opacity;ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);
   ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
  }else if(o.geometry.type==='CylinderGeometry'){
   stroke(point(new Vector3(0,0,-.5).applyMatrix4(o.matrixWorld)),point(new Vector3(0,0,.5).applyMatrix4(o.matrixWorld)),'#'+mat.color.getHexString(),Math.max(2,size));
  }else if(o.userData.plume){
   const [tx,ty,tz]=point(new Vector3(0,0,1).applyMatrix4(o.matrixWorld));
   if(tz<.6)return;
   const r=k*.43*o.parent.parent.scale.x;
   const gradient=ctx.createLinearGradient(x,y,tx,ty);
   gradient.addColorStop(0,'#beeaff');gradient.addColorStop(.22,'#fffaff');gradient.addColorStop(.5,'#ffa56cdb');gradient.addColorStop(1,'#ff7d2900');
   const theta=Math.atan2(ty-y,tx-x),dx=Math.sin(theta)*r,dy=-Math.cos(theta)*r;
   ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(x-dx,y-dy);ctx.lineTo(x+dx,y+dy);ctx.lineTo(tx+dx*.61,ty+dy*.61);ctx.lineTo(tx-dx*.61,ty-dy*.61);ctx.fill();
  }
 }
 render(scene,cam){
  scene.updateMatrixWorld();cam.updateMatrixWorld();this.f=this.h*.5*cam.projectionMatrix.elements[5];
  this.depth.fill(0);this.background(cam);
  const overlays=[];
  scene.traverseVisible(o=>{
   if(o.isSprite||o.isLine||o.isMesh&&(o.userData.plume||o.geometry.type==='CylinderGeometry'))overlays.push(o);
   else if(o.isMesh&&!o.material.isShaderMaterial)this.mesh(o,cam);
  });
  this.ctx.putImageData(this.frame,0,0);
  for(const o of overlays)this.overlay(o,cam);
 }
}
