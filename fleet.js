import * as T from './three.lib.js';
import {batch} from './bay.js';
const V=T.Vector3,tau=Math.PI*2;
const pale=0xe8eef0,steel=0x8997a0,iron=0x454f58,shadow=0x1b2931,amber=0xffc409;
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
  band(b,profile,[steel,pale,pale,pale,pale,pale,pale,pale,pale,0xc9d7dc]);
 }
 band(b,[[0,7.2],[6,7],[12,4.4],[14,.4]].map(([z,r])=>Array.from({length:16},(_,i)=>new V(r*Math.cos(i*tau/16),r*Math.sin(i*tau/16),z))),[0xbdc9ce,pale,0xf9faf1]);
 return b.bake(mat);
}
// Semi-submersible triangular frame. The turbine stands on one outer column.
function turbine(b,x,y,z,low,side,shapes){
 const {block,beam}=b,signal=0xffcb08;
 const pads=[[x,z],[x+side*78,z-28],[x+side*17,z-81]];
 for(const [j,[cx,cz]] of pads.entries()){
  const [ex,ez]=pads[(j+1)%3];
  tube(b,cx,cz,[[-8,13],[-1,13.4],[1.2,13],[16,12.5],[17,13.2],[18,13.2]],[0x404846,0xa47d18,signal,0xe0a009,amber],low?10:18);
  shapes.push([cx,cz,13,13,19]);
  beam([cx,13,cz],[ex,13,ez],4.6,signal);
  beam([cx,15.5,cz],[ex,15.5,ez],2.91,0xdca30c,0,0,.57);
  for(const end of [0,1]){
   const pt=(t,h)=>{const k=end?1-t:t;return [cx+(ex-cx)*k,h,cz+(ez-cz)*k]};
   beam(pt(.083,-1),pt(.329,12.8),2.43,amber);
   beam(pt(.143,1),pt(.294,12.8),1.56,signal);
  }
  for(let i=0;i<9;i++)shapes.push([cx+(ex-cx)*i/9,cz+(ez-cz)*i/9,5,5,16]);
  for(let i=0;i<10;i++){
   const pt=(a,h)=>[cx+12.64*Math.sin(a*tau/10),h,cz+12.64*Math.cos(a*tau/10)];
   beam(pt(i,18),pt(i,20),.22,amber);beam(pt(i,20),pt(i+1,20),.26,amber);
   if(i%3===0)block(...pt(i,14.5),1.4,.84,1.25,iron);
  }
  if(j){tube(b,cx,cz,[[18,4],[18.8,4],[19,3.57]],[iron,steel],10);continue}
  block(x+12*side,8,z+9,6,1,12,amber);
  for(let i=-1;i<=1;i++)beam([x+side*(11+1.8*i),-.4,z+14],[x+side*(11+1.8*i),18,z+14],.61,amber);
  for(let k=1;k<14;k++)beam([x+side*9,k*1.27,z+14],[x+side*13,k*1.27,z+14],.31,iron);
 }
 tube(b,x,z,[[18,8.8],[19,8.75],[20,8.33],[21,8.13],[y*.43,6.42],[y*.434,6.42],[y*.72,5.35],[y*.723,5.35],[y-8,4.44],[y-6,4.97]],[iron,steel,pale,pale,0xa4afb7,pale,0xb1b6c0,pale,iron],low?12:20);
 block(x,18,z+8.2,2.8,5.4,.57,iron);
 block(x,y-7,z-4,17,15,36,0xf9fcff,0,0,.91,.52);
 block(x,y+6,z-14,15.2,4.1,15,0xa8343a,0,0,.94,.23);
 block(x,y+7,z+1,11,1.35,12,pale);
 block(x,y-4,z-21.6,13,8,1,0x536275);
 for(let j=0;j<4;j++)block(x,y-3+j*1.9,z-22.15,13,.41,.55,steel);
 for(const s of [-1,1]){
  for(let i=0;i<3;i++)block(x+s*8.49,y-1.45,z-14+i*2.04,.45,4.69,1.18,0x9e2435);
  beam([x+s*4,y+9,z-12],[x+s*4,y+14,z-12],.42,iron);
  block(x+s*4,y+14,z-12,1,.7,1,0xff5454);
 }
}
// Offset runway, angled deck edge and a flared hull. Coordinates run from
// bow (-Z) to transom (+Z). The cross-sections also define collision widths.
function carrier(dst,cx,cz,id,colliders){
 // Scale the entire ship, including deck equipment and contact volumes.
 const scale=.63,X=0,Z=0,shapes=[];
 const pt=p=>[cx+p[0]*scale,p[1]*scale,cz+p[2]*scale];
 const v=p=>new V(...pt(p.toArray()));
 const b={
  block:(x,y,z,w,h,d,...args)=>dst.block(...pt([x,y,z]),w*scale,h*scale,d*scale,...args),
  beam:(a,b,w,c,i,k,h=w)=>dst.beam(pt(a),pt(b),w*scale,c,i,k,h*scale),
  face:(a,b,c,d,...args)=>dst.face(v(a),v(b),v(c),v(d),...args)
 };
 const {face,block,beam}=b;
 const point=(x,y,z)=>new V(X+x,y,Z+z);
 const box=(x,y,z,w,h,d,c,t=1,cut=0)=>block(X+x,y,Z+z,w,h,d,c,0,0,t,cut);
 const line=(x1,z1,x2,z2,w,c,h=40.34)=>beam([X+x1,h,Z+z1],[X+x2,h,Z+z2],w,c,0,0,.12);
 const marks=[[-299,-24,25],[-290,-31,32],[-278,-35,36],[-252,-42,42],[-214,-45,45],[-172,-48,47],[-138,-80,53],[-80,-83,60],[-37,-70,61],[84,-60,61],[135,-50,54],[230,-46,52],[286,-35,46],[306,-33,38]];
 const slice=(z,l,r,y)=>[point(l,y,z),point(r,y,z)];
 const strip=(a,c,col)=>face(a[0],a[1],c[1],c[0],col);
 for(let i=1;i<marks.length;i++){
  const [a,l,r]=marks[i-1],[d,u,v]=marks[i];
  const span=z=>Math.min(1,.026+(z+299)/111,1.05-(z-230)*.0028);
  const section=(z,left,right)=>{
   const w=span(z);
   return [[-7,-33*w,33*w],[1,-34*w,34*w],[4,-35*w,35*w],[26,-(39*w+3),(39*w+3)],[35,left,right],[39,left,right],[40,left,right]].map(([h,x,y])=>slice(z+Math.max(0,1-(z+299)/83)*(h<=4?29-h*.47:h===26?9:0),x,y,h));
  };
  const A=section(a,l,r),B=section(d,u,v);
  strip(A[6],B[6],i%2?0x434f5b:0x495361);
  for(let j=0;j<6;j++){
   const c=[0x89352e,shadow,0x617483,0x7a8992,iron,0x9cabad][j];
   for(let side=0;side<2;side++)face(A[j][side],B[j][side],B[j+1][side],A[j+1][side],c);
   if(i===1)strip(A[j],A[j+1],c);
   if(i===marks.length-1)strip(B[j],B[j+1],c);
  }
  line(l+1,a,u+1,d,1.3,pale);line(r-1,a,v-1,d,1.3,pale);
  // Perimeter catwalks, stanchions, angled deck supports and anti-fall net frames.
  for(const sign of [-1,1]){
   const edge=(t,h,reach=0)=>[(sign<0?l+(u-l)*t:r+(v-r)*t)+sign*reach,h,a+(d-a)*t];
   beam(edge(0,36,1.68),edge(1,36,1.68),4.4,steel,0,0,.78);
   for(const h of [38.1,39.8])beam(edge(0,h,3.7),edge(1,h,3.7),.28,pale);
   const count=Math.ceil((d-a)/7);
   for(let j=0;j<count;j++){
    const f=j/count;
    beam(edge(f,36,3.7),edge(f,39.9,3.7),.35,iron);
    beam(edge(f,32,-3),edge(f,36,3.8),.62,steel);
    if(i>4&&j%2===0){
     const p=edge(f,18);p[0]=sign*34;
     beam(p,edge(f,35,-1),2.31,0x637887,0,0,2.43);
    }
   }
  }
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
  if(z>-208&&z<245)for(const sign of [-1,1]){
   box(sign*40.94,22.73,z,1.2,2.58,5.1,shadow);
   if(z%3===0)box(sign*41.56,23.27,z,.47,.85,3.94,0xe7b577);
  }
  line(-28,z,27,z,.29,iron,40.09);
 }
 // Deck-edge elevators, hangar openings and boat galleries.
 for(const sign of [-1,1]){
  for(const [z,reach] of [[-131,sign>0?55:79],[-20,61],[92,58],[187,52]]){
   box(sign*42,9,z,2,18,41,shadow);
   box(sign*43.15,10,z,.7,16,38,0x374756);
   for(let j=0;j<8;j++)box(sign*43.64,11+1.82*j,z,.5,.26,38,0x74808a);
   for(const d of [-1,1]){
    box(sign*44,9,z+21*d,7,24,2.2,steel);
    beam([sign*38,6,z+d*19],[sign*reach,33,z+d*19],3.2,steel);
   }
   box(sign*(reach+41)*.5,29,z,reach-38,3.4,42,iron);
   box(sign*reach,31,z,6,4,43,steel);
   for(let j=0;j<5;j++)box(sign*(reach+3),32,z-15+j*7.3,1,2.34,3,pale);
  }
  for(let i=0;i<4;i++){
   const z=-254+i*8,w=(.026+(z+299)/111)*39+2.52;
   pipeHole(sign*w,24,z+10.66*(1-(z+299)/83),1.36);
  }
  // Recessed hawse pipe and anchor, stock and flukes.
  function pipeHole(x,y,z,r){
   for(let j=0;j<10;j++){
    const pt=(i,d)=>[x+sign*.55*d,y+r*Math.sin(i*tau/10)*d,z+r*Math.cos(i*tau/10)*d];
    face(...[pt(j,1),pt(j+1,1),pt(j+1,0),pt(j,0)].map(a=>new V(...a)),0x151f2c);
    beam(pt(j,1),pt(j+1,1),.48,steel);
   }
  }

  pipeHole(sign*30,22,-225,3);
  beam([sign*30,22,-225],[sign*28,12,-228],1.75,iron);
  for(const d of [-1,1]){
   beam([sign*28,12,-228],[sign*28+1.4*d,14,-228+d*5],1.47,iron);
   beam([sign*28+1.4*d,14,-228+d*5],[sign*29+1.4*d,17,-228+d*5],1.72,iron);
  }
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
 // Bridge supports and the mast's open lattice.
 for(const z of [1,14,38,51]){
  for(const side of [-1,1]){
   beam([43+side*10,49,z],[43+side*16,71,z],1.17,steel);
   beam([43+side*11,68,z],[43+side*16,73,z],1.27,pale);
  }
 }
 for(const [z,h] of [[10,43],[40,30]]){
  tube(b,X+43,Z+z,[[90,4.6],[94,5],[90+h,1.2],[96+h,.5]],[steel,iron,pale]);
  for(let j=0;j<4;j++)box(43,96+j*6,z,17-j*2,1.1,3,steel);
  for(const side of [-1,1]){
   beam([43+8*side,90,z],[43+1.1*side,91+h,z],1.25,steel);
   for(const j of [0,1]){
    const h0=100+j*12,w=19-j*5;
    beam([43,h0-6,z],[43+side*w,h0,z],1.07,iron);
    beam([43,h0,z],[43+side*w,h0,z],1.38,steel);
    beam([43,h0+2,z],[43+side*w,h0+2,z],.34,steel);
    for(let k=1;k<=6;k++)beam([43+side*w*k/6,h0,z],[43+side*w*k/6,h0+2,z],.22,pale);
   }
  }
  box(43,90+h,z,23,4,4,0x46667a,1,.28);
  box(43,96+h,z,1.5,2,1.5,0xff4a32);
 }
 for(const z of [-7,56])tube(b,X+37,Z+z,[[87,2],[92,5],[96,4.5],[99,1]],[steel,pale,pale]);
 shapes.push([X+43,Z+26,17,39,91],[X+43,Z+25,6,21,137]);
 // Parked aircraft with swept wings, twin fins, canopies and service tugs.
 function park(x,z,a){
  const jet=(u,y,v)=>point(x+1.4*(u*Math.cos(a)-v*Math.sin(a)),41+y*1.39,z+1.4*(v*Math.cos(a)+u*Math.sin(a)));
  const strut=(A,B,r,c)=>beam(jet(...A).toArray(),jet(...B).toArray(),r,c);
  const row=(v,y,w,h)=>Array.from({length:8},(_,i)=>jet(w*Math.cos(i*tau/8),y+h*Math.sin(i*tau/8),v));
  band(b,[row(-9,1.7,.04,.04),row(-5,1.78,.81,.72),row(-1,1.88,1.39,.84),row(4,1.81,1.62,.67),row(8,1.71,1.13,.57)],[steel,0xa4afbb,steel,steel]);
  strut([0,2.41,-5.1],[0,2.95,-2.13],1.35,0x293643);
  for(const d of [-1,1]){
   face(jet(d,2,-4),jet(5*d,2,.3),jet(5*d,2,3.4),jet(d,2,3.77),0xc4c8cc);
   face(jet(5*d,2,.3),jet(5.4*d,4,.8),jet(d*5.4,4,3.07),jet(5*d,2,3.4),steel);
   face(jet(d*1.39,2,2.04),jet(d*2.53,5.2,4.48),jet(d*2.53,5.2,6.13),jet(d*1.39,2,6.19),iron);
   face(jet(d,1.95,4),jet(d*4.23,1.76,6),jet(d*4.23,1.76,7.24),jet(d,1.95,8.35),steel);
   strut([d*.86,1.69,6.81],[d*.86,1.69,8.12],1.46,shadow);
   strut([d,1.31,1],[1.18*d,0,1.3],.36,shadow);
  }
  strut([0,1.44,-4],[0,0,-4],.35,shadow);
  shapes.push([x,z,7,10,48]);
 }
 for(let j=0;j<7;j++)park(38,94+j*24,-.64);
 for(let j=0;j<4;j++)park(-56+j*3,-58+j*23,.53);
 for(let j=0;j<3;j++)park(-30,159+j*27,.66);
 for(const z of [77,126,251]){
  box(26,40.5,z,6,3,10,amber);box(26,43,z+2,5,2,3,shadow);
 }
 for(const [x,z,w,d,h] of shapes)colliders.push([cx+x*scale,cz+z*scale,w*scale,d*scale,h*scale]);
}
export function fleet(root,group,mat,shapes,low,rand){
 const rotors=[],prototype=rotor(mat,low);
 for(const side of [-1,1])for(let j=0;j<17;j++){
  const x=side*(570+(j%3)*374),z=900-j*589,y=209+rand()*75;
  turbine(group,x,y,z,low,side,shapes);shapes.push([x,z,10,10,y+8]);
  const m=prototype.clone();m.position.set(x,y,z+19);m.rotation.y=side*.16;root.add(m);rotors.push(m);
 }
 [[-360,-1690],[425,-4350],[-531,2235]].forEach(([x,z],i)=>carrier(group,x,z,i,shapes));
 return rotors;
}
