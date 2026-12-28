import * as T from './three.lib.js';
const V=T.Vector3;
export const spans=[7.26,7.75,7.04],tips=[3.57,4.48,2.13];
export const nacelle=[1.51,1.29,1.68],tail=[6.35,6.99,6.08];
const accents=[0xf0a843,0x4bc5ca,0xeb6853];
const paint=[0x647083,0x414e63,0x909da9];
const cache=new Map();

// Airfoil stations run across the half span. Each station has a leading and
// trailing edge, half thickness and dihedral. The three jets have distinct plans.
const sections=[
 [[.05,-6.7,5.5,.63],[.68,-6.14,5.34,.56],[1.15,-5.29,5.02,.52],[1.68,-4.24,4.92,.54],[2.2,-3.67,4.88,.44],[2.72,-2.97,5.08,.3],[3.28,-2.31,4.77,.223],[4.86,-.49,4.29,.162],[6.49,1.38,3.82,.109],[7.3,2.32,3.59,.065]],
 [[.04,-7,6.31,.64],[.91,-6,5.98,.54],[1.65,-4.78,5.21,.52],[2.21,-3.57,5.31,.4],[2.68,-2.89,5.58,.29],[4.32,-.95,5.19,.18],[5.66,.56,5.39,.136],[7.81,3.21,4.49,.063]],
 [[.05,-6.45,5.04,.61],[.83,-5.58,4.85,.54],[1.49,-4.38,4.79,.49],[2.01,-3.81,4.5,.45],[2.69,-3.34,4.14,.31],[3.52,-2.75,3.69,.226],[5.6,-.94,2.76,.138],[7.09,.32,2.14,.074]]
];
function outline(model,x){
 const rows=sections[model];let i=1;
 while(i<rows.length-1&&x>rows[i][0])i++;
 const a=rows[i-1],b=rows[i],k=(x-a[0])/(b[0]-a[0]);
 return a.map((p,j)=>p+(b[j]-p)*k);
}
// The atlas is drawn in metres on one wing, then mirrored. It carries panel
// values, seams, access covers, fasteners and maintenance markings.
function etching(model){
 const c=document.createElement('canvas');c.width=1024;c.height=2048;
 const g=c.getContext('2d');
 if(!g.beginPath)return null;
 g.fillStyle='#868686';g.fillRect(0,0,1024,2048);
 g.scale(128,112);g.translate(0,10.75);
 function trace(points,stroke='#393939',width=.027,fill){
  g.beginPath();points.forEach(([x,z])=>g.lineTo(x,z));
  if(fill){g.closePath();g.fillStyle=fill;g.fill()}
  g.strokeStyle=stroke;g.lineWidth=width;g.stroke();
 }
 function rivets(a,b){
  const n=Math.floor(Math.hypot(a[0]-b[0],a[1]-b[1])/.119);
  for(let j=0;j<n;j++){
   const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n;
   g.fillStyle='#444';g.fillRect(x,z,.023,.028);
   g.fillStyle='#ccc';g.fillRect(x+.005,z+.015,.014,.01);
  }
 }
 const span=spans[model];
 const edge=(x,offset,back=false)=>[x,outline(model,x)[back?2:1]+offset];
 const front=sections[model].map(r=>edge(r[0],.25)),rear=sections[model].map(r=>edge(r[0],-.16,true));
 trace(front,'#494949',.025);trace(rear);
 for(const x of [2.46,3.14,4.54,5.85,span-.41]){
  const p=edge(x,.27),q=edge(x,-.19,true);
  trace([p,[x-.18,p[1]+.42],[x-.18,q[1]-.39],q]);rivets([x-.122,p[1]+.4],[x-.122,q[1]-.45]);
 }
 for(let i=0;i<3;i++){
  const x=[2.69,4.21,5.83][i],e=[4.16,5.79,span-.29][i];
  const p=[edge(x,-.055,true),edge(e,-.055,true),edge(e-.09,-.61,true),edge(x+.28,-.99,true)];
  trace(p,'#222',.037,i===1?'#6c6c6c':'#606060');
  trace([edge(x+.32,-1.08,true),edge(e-.04,-.69,true)],'#bbb',.017);
  rivets(edge(x+.36,-1.16,true),edge(e-.15,-.792,true));
 }
 for(let i=0;i<10;i++){
  const z=-5.8+i*1.096;
  trace([[0,z],[.41,z],[.54,z+.164],[1.18,z+.164],[1.35,z+.31],[2.56,z+.31]],'#515151',.019);
  rivets([.63,z+.207],[1.16,z+.207]);
 }
 trace([[.52,-5.76],[.69,-4.27],[.76,-2.29],[.49,-.92],[.35,2.74],[.57,3.09],[.57,6.3]],'#454545',.027);
 trace([[.9,-1.68],[1.13,-.87],[1.23,3.21],[1.08,3.6],[1.08,4.64]]);
 for(let i=0;i<4;i++){
  const x=[1.67,3.1,4.93,.015][i],z=[.15,1.09,1.25,1.92][i],r=[.31,.253,.164,.23][i];
  for(let j=0;j<3;j++){
   g.beginPath();g.arc(x,z,r-j*.038,0,Math.PI*2);g.strokeStyle=['#454545','#aaa','#555'][j];g.lineWidth=.024;g.stroke();
  }
  for(let k=0;k<14;k++){
   let a=k*.4488;g.fillStyle='#242424';g.fillRect(x+r*Math.cos(a),z+r*Math.sin(a),.028,.028);
  }
 }
 for(let i=0;i<6;i++){
  let z=-1.54+i*.137;
  trace([[1.16,z],[1.78,z+.084]],'#313131',.075);
  trace([[1.16,z+.044],[1.78,z+.128]],'#bbb',.015);
 }
 const x=3.79;
 trace([[x-.46,.03],[x+.02,.54],[x-.04,1.65],[x-.37,1.35],[x-.56,.49]],'#494949',.02,'#939393');
 for(const [x,z] of [[3.12,2.3],[.59,-.31],[5.43,1.46],[1.78,2.42]]){
  for(let j=0;j<4;j++)trace([[x,z+j*.05],[x+(j===2?.17:.25),z+j*.05]],'#d0d0d0',.023);
  trace([[x-.08,z],[x-.08,z+.15]],'#222',.065);
 }
 const t=new T.CanvasTexture(c);t.anisotropy=4;return t;
}
function builder(model,hostile){
 const pos=[],clr=[],kind=[],index=[];
 const trim=hostile?0xe53d28:accents[model],skin=paint[model],dark=0x202835,alloy=0x82909d;
 const lut=new Map();
 function point(p,col,tag){
  if(!lut.has(col))lut.set(col,new T.Color(col));
  const c=lut.get(col);pos.push(...p);clr.push(c.r,c.g,c.b);kind.push(tag);return kind.length-1;
 }
 function grid(rows,col,tag=0,loop=false){
  const n=rows[0].length;
  let prev;
  for(const row of rows){
   const here=row.map(p=>point(p,col,tag));
   if(prev)for(let j=0;j<n-(loop?0:1);j++){
    const k=(j+1)%n;
    index.push(prev[j],here[j],here[k],prev[j],here[k],prev[k]);
   }
   prev=here;
  }
 }
 const quad=(a,b,c,d,col,t=1)=>grid([[a,d],[b,c]],col,t);
 function lathe(x,rows,c,t=0,n=hostile?14:32){
  grid(rows.map(([z,y,w,h])=>Array.from({length:n},(_,i)=>{
   const a=i*2*Math.PI/n;return [x+Math.sin(a)*w,y+Math.cos(a)*h,z];
  })),c,t,true);
 }
 function pipe(a,b,r,col,tag=1,n=6){
  const axis=new V(...b).sub(new V(...a)).normalize();
  const ref=Math.abs(axis.y)>.94?new V(1,0,0):new V(0,1,0);
  const u=axis.clone().cross(ref).normalize(),v=axis.clone().cross(u);
  grid([a,b].map(p=>Array.from({length:n},(_,i)=>{
   let k=i*Math.PI*2/n;return new V(...p).addScaledVector(u,r*Math.sin(k)).addScaledVector(v,r*Math.cos(k)).toArray();
  })),col,tag,true);
 }
 const ext=tail[model],nx=nacelle[model],span=spans[model];
 const nose=-[9.86,10.5,9.31][model];
 lathe(0,[[nose,.052,.009,.014],[nose+.44,.064,.133,.108],[-7.47,.099,.51,.393],[-6.39,.127,.79,.521],[-5.33,.153,.949,.611],[-4.13,.156,1.14,.705],[-2.65,.151,1.44,.767],[-1.68,.15,1.57,.776],[.03,.138,1.74,.726],[1.75,.11,1.59,.646],[3.17,.081,1.12,.553],[4.74,.062,.742,.418],[5.27,.055,.358,.245],[ext-.39,.03,.024,.045]],skin);
 lathe(0,[[nose-.025,.052,.004,.009],[nose+.436,.064,.137,.115],[-7.47,.099,.517,.397]],0x384253,1);
 const glass=[[-6.03,.652,.045,.035],[-5.81,.69,.221,.212],[-5.38,.74,.398,.429],[-4.85,.81,.519,.586],[-4.15,.85,.584,.69],[-3.35,.87,.59,.68],[-2.65,.885,.551,.576],[-2.04,.887,.468,.41],[-1.43,.89,.344,.209],[-.74,.857,.092,.015]];
 lathe(0,glass,0x172532,2,36);
 lathe(0,glass.map(([z,y,w,h])=>[z,y-.075,w*1.102,h*.68]),0x1a2130,1);
 lathe(0,[[-2.39,.83,.465,.35],[-1.7,.83,.5,.4],[-.59,.78,.424,.313],[1.59,.649,.298,.261],[3.47,.499,.155,.147],[4.41,.427,.025,.034]],skin);
 for(const side of [-1,1]){
  const pt=(x,y,z)=>[side*x,y,z];
  const at=(x,v,lower=false)=>{
   const [,a,b,h]=outline(model,x);
   const k=Math.max(0,Math.min(1,v));
   const camber=h*(.035+Math.sin(Math.PI*(k**.7))**.58*.965);
   return pt(x,.042+.036*Math.cos(x*.72)+(lower?-camber:camber),a+(b-a)*k);
  };
  const stations=sections[model].map(a=>a[0]),steps=[0,.006,.025,.062,.12,.23,.36,.5,.64,.76,.86,.935,.98,1];
  for(const under of [true,false])grid(stations.map(x=>steps.map(v=>at(x,v,under))),skin);
  grid(steps.map(k=>[at(span+.03,k),at(span+.03,k,true)]),dark,1);
  for(const [v,offset,col] of [[.036,.008,alloy],[.006,.002,dark]]){
   grid(stations.map(x=>[at(x,offset),at(x,v)].map(([X,y,z])=>[X,y+.006,z])),col,1);
  }
  for(const [d,w,col] of [[0,.131,trim],[.189,.044,trim],[.288,.03,dark]]){
   grid(steps.map(k=>[at(span-d,k),at(span-d-w,k)].map(([X,y,z])=>[X,y+.016,z])),col,1);
  }
  for(let j=0;j<3;j++){
   const a=2.7+j*1.50,b=Math.min(span-.34,a+1.43);
   const seam=(x,off)=>{const [,front,rear]=outline(model,x);const p=at(x,1-off/(rear-front));p[1]+=.017;return p};
   pipe(seam(a,.89),seam(b,.56),.018,dark);
   pipe(seam(a,.17),seam(a,.89),.016,dark);
   for(let i=0;i<3;i++)pipe(seam(a+.071+i*.063,.73),seam(a+.071+i*.063,.55),.013,alloy);
  }
  const x=side*nx;
  lathe(x,[[-3.87,-.06,.27,.23],[-3.15,-.08,.717,.46],[-2.11,-.066,.873,.612],[-1.04,.008,.938,.729],[.36,.06,.957,.826],[1.46,.075,.947,.864],[2.49,.067,.927,.867],[3.37,.043,.885,.846],[ext-1.83,.026,.855,.793],[ext-1.37,.01,.819,.763]],skin);
  // Recessed inlet, angled ramp and metallic lip.
  const lip=[pt(.96,.205,-4.05),pt(2.31,.24,-3.63),pt(1.93,-.591,-3.38),pt(1.13,-.548,-3.81)];
  const back=lip.map(([a,b,c])=>[a,b,c+1.41]);
  grid([lip,back],0x2c3544,1,true);quad(...lip,0x090d14,1);
  for(let j=0;j<4;j++)pipe(lip[j],lip[(j+1)%4],.047,alloy);
  // Exhaust petals overlap along the axis, with an annular throat and ceramic liner.
  for(const [a,b,r,l,col] of [[1.44,1.31,.826,.819,dark],[1.31,1.06,.819,.824,0x767579],[1.06,.96,.832,.831,0x202632],[.96,.05,.821,.671,0x2b3038],[.05,0,.673,.582,0x262731],[0,.53,.581,.477,0x666477],[.53,.54,.48,.004,0x373055]]){
   lathe(x,[[ext-a,.015,r,r*.953],[ext-b,.015,l,l*.953]],col,3);
  }
  const radial=(a,z,r)=>[x+Math.cos(a)*r,.015+.953*Math.sin(a)*r,ext-z];
  const n=hostile?12:24;
  for(let j=0;j<n;j++){
   const a=j*Math.PI*2/n,b=(j+.91)*Math.PI*2/n;
   quad(radial(a,.982,.837),radial(b,.982,.837),radial(b-.018,.003,.674),radial(a+.018,.003,.674),j%2?0x77767a:0x535663,3);
   quad(radial(a,.023,.568),radial(b,.023,.568),radial(b,.51,.476),radial(a,.51,.476),0x656982,3);
   if(!hostile)pipe(radial(a,.733,.803),radial(a,.194,.72),.011,0xaaa19c,3,4);
  }
  // Two beveled swept rudders, full thickness at the hinge and narrow at the tips.
  const lean=[.42,.68,.31][model],height=[2.91,2.28,3.16][model];
  const fin=(u,v,bias=0)=>pt(nx-.39+u*height*lean+bias,.508+height*u,ext-4.92+u*2.61+(3.63-u*2.47)*v);
  for(const face of [-1,1]){
   const section=(u,v,pad=0)=>fin(u,v,face*((.097-.068*u)*Math.sin(Math.PI*v)**.54+pad));
   grid([0,.08,.29,.74,.96,1].map(u=>[0,.034,.12,.38,.71,.925,1].map(v=>section(u,v))),0x293643,1);
   for(const [a,b,col] of [[.81,.879,trim],[.77,.792,alloy],[.954,1,0x0d1624]])grid([a,b].map(u=>[0,.2,.43,.7,1].map(v=>section(u,v,.008))),col,1);
   const logo=(u,v)=>section(u,v,.014);
   quad(logo(.605,.245),logo(.605,.35),logo(.384,.532),logo(.32,.51),0xb3b9ba);
   quad(logo(.32,.51),logo(.384,.532),logo(.605,.642),logo(.605,.745),0xb3b9ba);
   pipe(logo(.065,.773),logo(.756,.796),.016,0x0d1420);
  }
  pipe(fin(.04,0),fin(1,0),.028,alloy);
  if(model!==1){
   const foil=(u,v,y)=>pt(nx+.42+u*2.37,.01-.156*u+y,ext-3.22+u*2.486+(3.36-u*2.42)*v);
   for(const sign of [-1,1])grid([0,.4,1].map(u=>[0,.06,.36,.76,1].map(v=>foil(u,v,sign*(.014+.086*Math.sin(v*3.14))))),skin);
   pipe(foil(.91,0,.073),foil(.91,1,.073),.048,trim);
  }
  // Flush gun fairings are rooted in the wing. The tip and flash share one reference.
  lathe(side*3.07,[[-2.33,.123,.066,.075],[-1.74,.139,.192,.173],[-.68,.16,.162,.163],[.67,.158,.02,.021]],skin);
  pipe(pt(3.07,.13,-2.64),pt(3.07,.13,-2.11),.079,0x272834,1,12);
  pipe(pt(3.07,.13,-2.64),pt(3.07,.13,-2.57),.09,0x85858a,1,12);
  if(!hostile){
   for(let j=1;j<glass.length;j++){
    const rail=([z,y,w,h])=>pt(w*1.01,y+.042,z);
    pipe(rail(glass[j-1]),rail(glass[j]),.037,dark);
   }
   for(const i of [4,7]){
    const [z,y,w,h]=glass[i];
    const hoop=a=>pt(Math.sin(a)*w*1.006,y+h*Math.cos(a)*1.006,z);
    for(let j=0;j<12;j++)pipe(hoop(j*.131),hoop((j+1)*.131),.018,0x2d3037);
   }
   for(let j=0;j<8;j++){
    const z=2.09+j*.141;
    pipe(pt(.47,.589-.019*j,z),pt(.84,.592-.019*j,z+.071),.044,0x141c28);
   }
   pipe(pt(.136,.904,-.06),pt(.136,1.228,.161),.034,0x48515a);
   pipe(pt(.136,1.228,.161),pt(.136,.88,.191),.026,0x3b4454);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(clr,3));
 g.setAttribute('part',new T.Float32BufferAttribute(kind,1));
 g.setIndex(index);g.computeVertexNormals();return g;
}
export function buildJet(hostile,model,finish,flare){
 const key=hostile?'foe':model;
 if(!cache.has(key))cache.set(key,{geometry:builder(model,hostile),material:finish(etching(model))});
 const {geometry,material}=cache.get(key),group=new T.Group(),body=new T.Mesh(geometry,material);
 group.userData.model=model;group.add(body);
 body.castShadow=true;body.receiveShadow=true;
 for(const s of [-1,1]){
  const port=new T.Group();port.name='port'+s;port.position.set(3.07*s,.13,-2.64);group.add(port);
  if(!hostile){
   const lamp=flare(s>0?0x38ffbc:0xff3944,.52);
   lamp.position.set(s*(spans[model]-.035),.096,tips[model]-.18);group.add(lamp);
  }
 }
 return group;
}
