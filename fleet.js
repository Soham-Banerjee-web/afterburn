import * as T from './three.lib.js';
import {batch} from './bay.js';
const V=T.Vector3,tau=Math.PI*2;
const pale=0xe8eef0,steel=0x8997a0,iron=0x454f58,shadow=0x1b2931,amber=0xffb930;
// All static details share one mesh. Curved sections are joined by bands.
function band(b,rings,colors,cap=true){
 const n=rings[0].length;
 for(let i=1;i<rings.length;i++){
  const a=rings[i-1],c=rings[i];
  for(let j=0;j<n;j++){
   const k=(j+1)%n;
   b.face(a[j],a[k],c[k],c[j],colors[(i-1)%colors.length]);
  }
 }
 const q=rings.at(-1);
 if(cap)for(let j=1;j<n-1;j++)b.face(q[0],q[j],q[j+1],q[j+1],colors.at(-1));
}
function tube(b,x,z,levels,colors,n=12){
 band(b,levels.map(([y,r])=>Array.from({length:n},(_,i)=>new V(x+Math.sin(i*tau/n)*r,y,z+Math.cos(i*tau/n)*r))),colors);
}
function rotor(mat,low){
 const b=batch(true);
 // Blade loft, sweeping the tip downwind and twisting the chord from root to tip.
 for(let k=0;k<3;k++){
  const a=k*tau/3,s=Math.sin(a),c=Math.cos(a);
  const sections=[[4,3.15],[9,3.35],[22,5.85],[36,5.1],[63,3.85],[86,2.75],[101,2.31],[105,2.13],[113,1.68],[121,.83],[124,.18]];
  const profile=sections.map(([r,w])=>{
   const t=r/124,pitch=.59*(1-t)**2+.052;
   return Array.from({length:low?6:10},(_,i)=>{
    const f=i*tau/(low?6:10),u=w*Math.cos(f),v=w*Math.sin(f)*(.14+.67*Math.exp(-r*.065));
    const q=u*Math.cos(pitch)-v*Math.sin(pitch)+.45*w-3.1*t*t;
    return new V(r*c-q*s,r*s+q*c,Math.sin(pitch)*u+Math.cos(pitch)*v+5*t*t);
   });
  });
  band(b,profile,[steel,pale,pale,pale,pale,pale,0xdb3822,pale,0xe34a31,0xe34a31]);
 }
 band(b,[[0,7.2],[6,7],[12,4.4],[14,.4]].map(([z,r])=>Array.from({length:16},(_,i)=>new V(r*Math.cos(i*tau/16),r*Math.sin(i*tau/16),z))),[0xbdc9ce,pale,0xf9faf1]);
 return b.bake(mat);
}
function turbine(b,x,y,z,low){
 const {block,beam}=b;
 tube(b,x,z,[[-4,11],[4,11],[5,10.6],[18,10.6],[19,12],[21,12],[22,9.4],[30,9],[31,8.9],[y*.44,7],[y*.445,7],[y*.72,5.9],[y*.724,5.9],[y-8,4.5],[y-6,5]],[iron,shadow,0xf0a408,amber,0xffc61b,iron,0xffbd14,0xd8911b,pale,0x97a6ad,pale,0xa2b0b6,pale,iron],low?10:18);
 block(x,y-7,z-4,17,15,36,0xdbe4e9,0,0,.91,.52);
 block(x,y-3,z-18,15,4,10,iron);
 block(x,y+7,z-5,12,2,20,pale);
 block(x,y+10,z-13,2,2,2,0xff4933);
 beam([x,y+8,z-13],[x,y+14,z-13],.45,iron);
 for(const sign of [-1,1]){
  block(x+sign*8.37,y-3,z-7,.34,3.7,13,0x486475);
  beam([x+sign*2,-1,z+11],[x+sign*2,21,z+11],1,amber);
 }
 for(let j=1;j<=10;j++)beam([x-2,j*1.8,z+11],[x+2,j*1.8,z+11],.43,iron);
 for(let j=0;j<12;j++){
  const pt=(a,h)=>[x+11.7*Math.sin(a*tau/12),h,z+11.7*Math.cos(a*tau/12)];
  beam(pt(j,21),pt(j,24),.42,amber);beam(pt(j,24),pt(j+1,24),.48,amber);
 }
}
// Offset runway, angled deck edge and a flared hull. Coordinates run from
// bow (-Z) to transom (+Z). The cross-sections also define collision widths.
function carrier(b,X,Z,id,shapes){
 const {face,block,beam}=b;
 const point=(x,y,z)=>new V(X+x,y,Z+z);
 const box=(x,y,z,w,h,d,c,t=1,cut=0)=>block(X+x,y,Z+z,w,h,d,c,0,0,t,cut);
 const line=(x1,z1,x2,z2,w,c,h=40.34)=>beam([X+x1,h,Z+z1],[X+x2,h,Z+z2],w,c,0,0,.12);
 const marks=[[-299,-24,25],[-252,-42,42],[-172,-48,47],[-138,-80,53],[-80,-83,60],[-37,-70,61],[84,-60,61],[135,-50,54],[230,-46,52],[286,-35,46],[306,-33,38]];
 const slice=(z,l,r,y)=>[point(l,y,z),point(r,y,z)];
 const strip=(a,c,col)=>face(a[0],a[1],c[1],c[0],col);
 for(let i=1;i<marks.length;i++){
  const [a,l,r]=marks[i-1],[d,u,v]=marks[i];
  const span=z=>Math.min(1,.12+(z+299)/145,1.08-(z-230)*.0028);
  const section=(z,left,right)=>{
   const w=span(z);
   return [[-4,-33*w,33*w],[3,-34*w,34*w],[7,-34*w,34*w],[27,-40*w,40*w],[36,left,right],[39,left,right],[40,left,right]].map(([h,x,y])=>slice(z,x,y,h));
  };
  const A=section(a,l,r),B=section(d,u,v);
  strip(A[6],B[6],i%2?0x555f68:0x576069);
  for(let j=0;j<6;j++){
   const c=[0x89352e,shadow,0x617483,0x7a8992,iron,0x9cabad][j];
   for(let side=0;side<2;side++)face(A[j][side],B[j][side],B[j+1][side],A[j+1][side],c);
   if(i===1)strip(A[j],A[j+1],c);
   if(i===marks.length-1)strip(B[j],B[j+1],c);
  }
  line(l+1,a,u+1,d,1.3,pale);line(r-1,a,v-1,d,1.3,pale);
  const min=(l+u)/2,max=(r+v)/2;
  shapes.push([X+(min+max)/2,Z+(a+d)/2,(max-min)/2,(d-a)/2,40]);
  for(let j=0;j<(d-a)/12;j++){
   const t=j*12/(d-a);
   for(const side of [-1,1]){
    const x=side<0?l*(1-t)+u*t:r*(1-t)+v*t;
    box(x,40.3,a+12*j,1.3,1.2,2.1,j%4?0xc3f1ff:amber);
    if(j%3===0){box(x+side*1.2,32,a+12*j,5,4,8,steel);box(x+side*2,36,a+12*j,3,1,7,pale)}
   }
  }
 }
 for(let z=-280;z<294;z+=11){
  const width=Math.min(29,(z+318)*.41);
  for(const sign of [-1,1]){
   box(sign*width,19,z,2,4,7,shadow);
   if(z%3===0)box(sign*width,24,z,2,1,4,0xfbd79f);
  }
  line(-28,z,27,z,.29,iron,40.09);
 }
 // Catapults and blast deflectors.
 for(const s of [-1,1]){
  const x=s*17;
  line(x,-277,x,-72,3.7,shadow);line(x,-277,x,-72,.81,steel,40.57);
  for(const side of [-1,1])line(x+side*6,-264,x+side*6,-80,.75,pale);
  for(let i=0;i<7;i++)box(x-9+i*3,40.12,-69,2.82,.44,10,0x77828a);
  line(x-10,-63,x+10,-63,1.6,amber);
 }
 const track=z=>-23+.141*z;
 for(const s of [-1,1]){
  const t=z=>track(z)+s*20.4;
  line(t(-128),-128,t(301),301,3.9,shadow,40.67);
  line(t(-128),-128,t(301),301,2.3,pale,40.82);
  for(let j=0;j<25;j++){
   const z=j*16-117;
   line(t(z)+s*3.2,z,t(z)+s*3.2,z+9,1.17,amber,40.71);
  }
 }
 line(track(-135),-135,track(303),303,3.8,iron,40.52);
 for(let z=-120;z<290;z+=21)line(track(z),z,track(z+15),z+15,1.9,0xffbf54,40.76);
 for(let z=158;z<227;z+=19)line(track(z)-23,z+3,track(z)+23,z-3,1,0x1d2830,40.95);
 for(let j=0;j<6;j++)line(track(285)-14+j*5.6,276,track(285)-12+j*5.6,293,3.5,pale,40.87);
 // Painted bow numbers.
 const digits=['07','12','26'][id];
 const glyph={0:'abcdef',1:'bc',2:'abdeg',6:'acdefg',7:'abc'};
 const lines=[[0,0,11,0],[11,0,11,11],[11,11,11,22],[0,22,11,22],[0,11,0,22],[0,0,0,11],[0,11,11,11]];
 for(let j=0;j<2;j++)for(const letter of glyph[digits[j]]){
  const [x,z,u,v]=lines[letter.charCodeAt(0)-97],left=-13+j*15;
  line(left+x,z-294,left+u,v-294,2.25,pale,41);
 }
 // Air traffic control island, wrap-around bridge glass and sensor platforms.
 box(43,40,28,27,33,78,steel,.78,.23);
 for(const [y,w,d] of [[57,31,69],[72,34,63],[82,31,47]]){
  box(43,y,25,w,2,d,iron,1,.22);box(43,y+2,25,w*.87,5,d*.9,0x1c3a4b,1.06,.25);
  for(let i=-3;i<=3;i++)box(43,y+2,25+i*d*.104,w*.94,5,.86,0xced8da);
  box(43,y+7,25,w,1.8,d,0xa9bac3,1,.31);
 }
 for(const [z,h] of [[10,43],[40,30]]){
  tube(b,X+43,Z+z,[[90,4.6],[94,5],[90+h,1.2],[96+h,.5]],[steel,iron,pale]);
  for(let j=0;j<4;j++)box(43,96+j*6,z,17-j*2,1.1,3,steel);
  box(43,90+h,z,23,4,4,0x46667a,1,.28);
  box(43,96+h,z,1.5,2,1.5,0xff4a32);
 }
 for(const z of [-7,56])tube(b,X+37,Z+z,[[87,2],[92,5],[96,4.5],[99,1]],[steel,pale,pale]);
 shapes.push([X+43,Z+26,17,39,91],[X+43,Z+25,6,21,137]);
 // Parked aircraft with swept wings, twin fins, canopies and service tugs.
 function park(x,z,a){
  const jet=(u,y,v)=>point(x+u*Math.cos(a)-v*Math.sin(a),41+y,z+v*Math.cos(a)+u*Math.sin(a));
  const fin=(s,c)=>face(jet(s*2,2,2),jet(s*3,7,5),jet(s*3,7,8),jet(s*2,2,9),c);
  beam(jet(0,1,-9).toArray(),jet(0,1,9).toArray(),3.6,0x98a9b7,0,0,2.8);
  beam(jet(0,2.8,-6).toArray(),jet(0,2.8,-1).toArray(),2,0x203849);
  for(const s of [-1,1]){
   face(jet(0,1,-7),jet(9*s,1,2),jet(9*s,1,5),jet(0,1,3),0xb8c5ce);
   face(jet(0,1,5),jet(5*s,1,8),jet(5*s,1,10),jet(0,1,9),steel);
   fin(s,0x374c60);
  }
 }
 for(let j=0;j<7;j++)park(39,94+j*23,-.64);
 for(let j=0;j<4;j++)park(-56+j*3,-58+j*23,.53);
 for(let j=0;j<3;j++)park(-30,159+j*27,.66);
 for(const z of [77,126,251]){
  box(26,40.5,z,6,3,10,amber);box(26,43,z+2,5,2,3,shadow);
 }
}
export function fleet(root,group,mat,shapes,low,rand){
 const rotors=[],prototype=rotor(mat,low);
 for(const side of [-1,1])for(let j=0;j<17;j++){
  const x=side*(570+(j%3)*374),z=900-j*589,y=209+rand()*75;
  turbine(group,x,y,z,low);shapes.push([x,z,10,10,y+8]);
  const m=prototype.clone();m.position.set(x,y,z+19);m.rotation.y=side*.16;root.add(m);rotors.push(m);
 }
 [[-360,-1690],[425,-4350],[-531,2235]].forEach(([x,z],i)=>carrier(group,x,z,i,shapes));
 return rotors;
}
