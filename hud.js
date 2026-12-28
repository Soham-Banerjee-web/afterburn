import {Vector3 as V} from './three.lib.js';
const white='#efffff',gold='#ffb171',green='#81ffd2',red='#ff654e',dark='#061829ae';
export function hud(ctx,g,touch){
 const w=innerWidth,h=innerHeight,c=w/2,port=w<h,small=h<550||w<760;
 const unit=small?11:14,pad=small?14:28;
 ctx.clearRect(0,0,w,h);
 ctx.lineJoin='round';ctx.lineWidth=1.55;
 ctx.shadowBlur=3;ctx.shadowColor='#001529ef';ctx.shadowOffsetY=1;
 function line(points,color=white,lw=1.4,fill=false){
  ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=lw;ctx.beginPath();
  for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
  if(fill)ctx.fill();else ctx.stroke();
 }
 function text(t,x,y,color=white,n=unit,align='center',head=false){
  ctx.font=(head?'normal ':'bold ')+n+'px '+(head?'Heading,sans-serif':'Mono,monospace');
  ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(t,x,y);
 }
 function circle(x,y,r,color,lw=1,fill=false){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=lw;fill?ctx.fill():ctx.stroke();
 }
 function box(x,y,a,b,color=dark){ctx.fillStyle=color;ctx.fillRect(x,y,a,b)}
 if(g.flash>0){
  const f=ctx.createRadialGradient(c,h*.5,1,c,h*.5,Math.hypot(w,h)*.5);
  f.addColorStop(.35,'#ff000000');f.addColorStop(1,'rgba(255,50,12,'+g.flash*1.9+')');box(0,0,w,h,f);
 }
 const heading=(g.yaw*180/Math.PI%360+360)%360,top=port?95:small?27:39;
 const compass=port?98:Math.min(198,w*.19);
 for(let i=Math.floor(heading)-30;i<=heading+30;i++){
  const x=c+(i-heading)*(compass/30);
  if(i%5!==0||Math.abs(i-heading)<(port?10:6)||Math.abs(i-heading)>30)continue;
  line([x,top-6,x,top+(i%10===0?4:0)],'#efffffbd',1.4);
  if(i%10===0)text(({0:'N',90:'E',180:'S',270:'W'})[(i+360)%360]||String((i+360)%360).padStart(3,'0'),x,top-11,white,unit-2);
 }
 box(c-23,top-18,46,24);text(String(Math.round(heading)%360).padStart(3,0),c,top-1,white,14);
 line([c-5,top+10,c,top+15,c+5,top+10],gold,1,true);
 const sy=small?29:43;
 text(g.free?'FREE FLIGHT':'WAVE   0'+g.wave+' / 03',pad,sy,white,small?19:25,'left',true);
 text(g.free?(g.distance/1000).toFixed(1)+' KM':g.kills+' / 12  KILLS',pad,sy+unit+5,white,unit,'left');
 if(!g.free){
  const len=small?96:136;
  box(pad,sy+unit+14,len,5);
  box(pad,sy+unit+14,len*g.health/100,5,g.health<40?red:green);
  text('HULL '+g.health+'%',pad,sy+unit*2+23,white,unit-1,'left');
 }
 const cross=g.p.clone().addScaledVector(g.forward,1500).project(g.camera);
 const ty=(1-cross.y)*h*.5;
 for(const sign of [-1,1]){
  const x=c+sign*(port?c-43:Math.min(w*.34,h*.64)),y=ty+4;
  const value=Math.round(sign<0?g.speed*3.6:g.p.y),width=small?52:70;
  if(!port)for(let k=-4;k<=4;k++)if(Math.abs(k)>1){
   const a=x-sign*width*.44,b=y+k*(small?10:15);
   line([a,b,a+sign*(k%2?7:15),b],'#eaffffbf',1.25);
  }
  box(x-width/2,y-14,width,28);text(value,x,y+6,white,small?16:20);
  line([x-sign*width*.5,y-14,x-sign*width*.5,y+14],green,2);
  text(sign<0?'KM/H':'ALT M',x,y+29,white,unit-1);
 }
 if(!g.free){
  let onTarget=false;
  for(const e of g.enemies){
   const v=e.p.clone().project(g.camera);
   let x=(v.x+1)*c,y=(1-v.y)*h*.5;
   const selected=e===g.target,locked=selected&&g.lock===1;
   const color=locked?green:selected?gold:'#ff8872';
   if(v.z>1||v.z< -1||x<26||x>w-26||y<52||y>h-40){
    const rel=e.p.clone().sub(g.p).applyQuaternion(g.camera.quaternion.clone().invert());
    const angle=Math.atan2(-rel.y,Math.abs(rel.x)<1&&rel.z>0?1:rel.x);
    x=c+Math.cos(angle)*w*(port?.429:.445);y=h*.46+Math.sin(angle)*h*.29;
    if(port&&Math.abs(y-ty)<43)y=ty+(y<ty?-52:52);ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    line([10,0,-7,-6,-3,0,-7,6],color,1,true);ctx.restore();continue;
   }
   const r=Math.min(65,Math.max(small?13:18,h*19/e.range));
   if(selected&&Math.hypot(x-c,y-ty)<r+26)onTarget=true;
   if(!locked)for(const i of [-1,1])for(const j of [-1,1])line([x+i*r*.5,y+j*r,x+i*r,y+j*r,x+i*r,y+j*r*.5],color,selected?2.4:1.6);
   if(selected&&g.lock>0){
    ctx.beginPath();ctx.arc(x,y,r+6,-Math.PI/2,Math.PI*(2*g.lock-.5));ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
   }
   text(Math.round(e.range)+' M',x,y+r+unit+10,white,unit-1);
   if(locked)text('LOCK',x,y-r-11,color,unit);
  }
  ctx.save();if(onTarget)ctx.globalAlpha=.5;
  const radius=onTarget?6:small?11:15;
  circle(c,ty,radius,'#edffffce',1.45);circle(c,ty,1.9,white,1,true);
  for(let i of [-1,1]){
   line([c+i*(radius-4),ty,c+i*(radius+10),ty],white,1.6);
   if(g.hit>0)for(let j of [-1,1])line([c+i*9,ty+j*9,c+i*19,ty+j*19],gold,3);
  }
  line([c,ty-radius-9,c,ty-radius+3],white);
  ctx.restore();
  if(!touch||port||h>520){
   const r=port?31:small?40:60,rx=port?w-47:pad+r,ry=port?143:h-r-26;
   circle(rx,ry,r,dark,1,true);circle(rx,ry,r,'#cdf5ffb0');circle(rx,ry,r*.52,'#bceaff55');
   line([rx-r,ry,rx+r,ry],'#bceaff66');line([rx,ry-r,rx,ry+r],'#bceaff66');
   line([rx,ry-7,rx-5,ry+5,rx,ry+3,rx+5,ry+5],green,1,true);
   for(const e of g.enemies){
    const a=e.p.clone().sub(g.p),b=Math.atan2(a.x,-a.z)-g.yaw,d=Math.min(r-3,r*e.range/2200);
    circle(rx+Math.sin(b)*d,ry-Math.cos(b)*d,3,e===g.target?gold:red,1,true);
   }
  }
  if(!touch){
   const ry=h-61;
   text('SCORE  '+String(g.score).padStart(6,'0'),w-pad,ry-27,white,unit+3,'right');
   text(g.jammed?'OVERHEAT':'CANNON',w-pad,ry,g.jammed?red:white,unit,'right');
   box(w-pad-190,ry-10,92,6);box(w-pad-190,ry-10,92*clamp01(1-g.heat),6,g.jammed?red:green);
   text('MISSILE  '+(g.cool>0?g.cool.toFixed(1)+' S':g.lock===1?'LOCKED':'READY'),w-pad,ry+26,g.cool?white:green,unit,'right');
   if(g.time<14&&h>550)text('E  TRACK    SPACE  FIRE    F  MISSILE',c,h-28,white,unit-1);
  }else{
   const y=port?h*.683:h-22;
   text(g.jammed?'COOLING':g.tracking?'TRACKING':'',c,y,g.jammed?red:white,11);
   if(g.heat>.01){box(c-38,y+5,76,3);box(c-38,y+5,76*clamp01(1-g.heat),3,g.jammed?red:green)}
  }
 }
 let msg=g.warning?'PULL UP':g.timer>0?g.notice:g.interval>0?(g.wave===3?'AIRSPACE CLEAR':'WAVE CLEAR'):g.boost?'AFTERBURNER':'';
 if(!msg&&!g.free&&touch&&g.time<7)msg='TAP TRACK TO FOLLOW';
 if(msg&&!g.finish){
  const size=small?14:19,y=port?h*.254:Math.max(top+49,h*.185);
  ctx.font=size+'px Heading';const length=ctx.measureText(msg).width+28;
  box(c-length/2,y-size,length,size+7,g.warning?'#bc3212e0':dark);
  text(msg,c,y,white,size,'center',true);
 }
}
function clamp01(x){return Math.max(0,Math.min(1,x))}
