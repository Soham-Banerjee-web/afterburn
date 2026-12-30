import * as T from './three.lib.js';
const V=T.Vector3;
// Metres, measured on the clean airframe. These are game models, gear retracted.
export const types=[
 {name:'F/A-18F Super Hornet',short:'F/A-18F',length:18.5,span:13.68,height:4.87},
 {name:'F-22 Raptor',short:'F-22',length:18.9,span:13.6,height:5.1},
 {name:'Rafale M',short:'Rafale M',length:15.3,span:10.9,height:5.3}
];
export const spans=[7.26,7.75,7.04],tips=[2.74,2.54,3.98];
export const nacelle=[.879,1.17,.854],tail=[6.91,6.17,6.48];
const ports=[[.32,.34,-6.71],[1.75,.38,-3.81],[1.37,-.38,-3.87]];
const accents=[0x34445a,0x91969b,0x6b7782];
const paint=[0x94a6bf,0x626b74,0xa7adb2];
const cache=new Map();
// Independent airfoil stations. X, leading and trailing Z, maximum half thickness.
const sections=[
 [[.02,-6,5,.45],[.72,-5.57,4.74,.36],[1.12,-5.09,4.32,.32],[1.62,-4.21,3.85,.25],[1.96,-3.49,3.61,.21],[2.05,-2.6,3.49,.18],[2.095,-1.86,3.49,.17],[2.82,-1.39,3.4,.16],[4.83,-.13,3.1,.12],[5.23,.12,3.04,.105],[7.26,1.40,2.73,.062]],
 [[.03,-6.72,5.36,.69],[.93,-5.87,5.2,.71],[1.68,-5.05,4.89,.65],[2.67,-4.16,4.75,.55],[2.72,-2.98,4.71,.44],[3.51,-2.19,4.39,.31],[5.45,-.25,3.65,.21],[7.28,1.58,2.94,.125],[7.75,2.05,2.50,.075]],
 [[.04,-5.06,4.92,.61],[.82,-4.74,4.78,.46],[1.48,-4.04,4.7,.31],[1.98,-3.19,4.64,.245],[2.68,-2.31,4.56,.219],[3.56,-1.22,4.45,.178],[5.62,1.35,4.18,.11],[7.04,3.12,4.01,.065]]
];
// Z, centre height, half width and half height of each fuselage frame.
const bodies=[
 [[-10.48,-.18,.01,.01],[-9.67,-.127,.245,.21],[-8.44,-.08,.484,.426],[-7.27,-.016,.603,.56],[-6.55,.016,.659,.648],[-5.51,.072,.693,.71],[-4.72,.098,.725,.76],[-3.1,.107,.84,.787],[-1.19,.1,1.13,.804],[.76,.089,1.23,.744],[2.25,.051,1.16,.61],[4.54,.046,.72,.461],[6.18,.024,.35,.239],[6.43,0,.048,.038]],
 [[-11.1,-.153,.015,.013],[-10.47,-.092,.412,.18],[-9.41,-.013,.803,.369],[-8.83,.009,.946,.46],[-7.06,.075,1.117,.62],[-6.12,.096,1.167,.708],[-5,.125,1.35,.827],[-4.11,.162,1.733,.916],[-3.07,.162,2.153,.989],[-1.03,.142,2.534,1.027],[1.28,.106,2.593,.913],[3.75,.058,2.443,.782],[4.95,.035,2.22,.64],[5.57,.015,1.898,.424]],
 [[-9.46,-.28,.009,.009],[-8.8,-.201,.255,.212],[-7.36,-.084,.601,.468],[-6.52,.029,.733,.615],[-5.24,.113,.812,.723],[-4.42,.144,.902,.75],[-3.62,.134,1.062,.811],[-2.12,.126,1.425,.868],[.33,.104,1.628,.88],[2.7,.067,1.453,.754],[4.7,.039,1.06,.562],[5.81,.03,.44,.393],[6.14,.039,.133,.155]]
];
const canopies=[
 [[-6.91,.605,.03,.01],[-6.36,.676,.383,.347],[-5.75,.712,.475,.592],[-5.12,.74,.506,.698],[-4.46,.775,.501,.689],[-3.91,.792,.488,.66],[-3.26,.828,.49,.689],[-2.62,.85,.46,.64],[-2.06,.875,.404,.517],[-1.61,.886,.289,.287],[-1.28,.894,.075,.042]],
 [[-7.83,.595,.02,.01],[-7.19,.682,.321,.292],[-6.62,.753,.448,.602],[-6.04,.794,.538,.76],[-5.53,.823,.562,.797],[-4.93,.924,.511,.635],[-4.27,1,.373,.37],[-3.61,1.098,.129,.057]],
 [[-6.76,.578,.046,.019],[-6.19,.685,.347,.325],[-5.52,.75,.502,.681],[-4.83,.813,.523,.784],[-4.27,.87,.468,.73],[-3.78,.913,.45,.58],[-3.16,.981,.322,.331],[-2.51,1,.1,.086]]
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
 const stealth=model===1,delta=model===2;
 const hull=bodies[model],glass=canopies[model];
 const half=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e);
 function frame([z,y,w,h],factor=1){
  // A broad chine and faceted upper deck replace the round cross section on the Raptor.
  if(stealth)return [[0,1],[.48,.895],[.91,.31],[1,.065],[1,-.035],[.77,-.8],[.48,-1],[-.48,-1],[-.77,-.8],[-1,-.035],[-1,.065],[-.91,.31],[-.48,.895]].map(([a,b])=>[a*w*factor,y+b*h*factor,z]);
  return Array.from({length:32},(_,j)=>{let a=j*Math.PI/16;return [w*half(Math.sin(a),delta?.91:.99)*factor,y+h*Math.cos(a)*factor,z]});
 }
 grid(hull.slice(0,3).map(a=>frame(a)),[0x596577,0x969a9e,0x8d9298][model],1,true);
 grid(hull.slice(2).map(a=>frame(a)),skin,0,true);
 const noseBand=hull[2];
 grid([frame(noseBand,1.003),frame([noseBand[0]+.028,...noseBand.slice(1)],1.009)],0x414a55,1,true);
 const arch=([z,y,w,h],a,r=1)=>[w*Math.sin(a)*r,y+h*Math.cos(a)*r,z];
 const windowRows=glass.map(row=>Array.from({length:25},(_,i)=>arch(row,(i-12)*Math.PI/24)));
 // Save the clear bubble separately so that the seat, pilot and coaming are visible.
 const cover=new T.BufferGeometry(),verts=[];
 for(let i=1;i<windowRows.length;i++)for(let k=0;k<24;k++){
  const a=windowRows[i-1],b=windowRows[i];
  verts.push(...a[k],...b[k],...b[k+1],...a[k],...b[k+1],...a[k+1]);
 }
 cover.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 cover.computeVertexNormals();
 for(const [z,y,w,h] of glass.slice(1,-1)){
  lathe(0,[[z-.22,y+.027,w*.92,.046],[z+.22,y+.039,w*.93,.05]],0x19242c,1,10);
 }
 for(const z of model===0?[-5.06,-3.18]:stealth?[-5.74]:[-4.73]){
  const y=model===0?(z<-4?1.11:1.195):1.23;
  lathe(0,[[z+.06,y-.047,.242,.22],[z+.27,y-.019,.205,.262],[z+.39,y-.083,.175,.2]],0x20252a,1,12);
  lathe(0,[[z-.265,y,.081,.07],[z-.17,y,.174,.168],[z,y,.185,.211],[z+.135,y,.13,.145]],0xb0b6ae,1,16);
  lathe(0,[[z-.279,y+.032,.071,.05],[z-.186,y+.04,.179,.076],[z-.114,y+.066,.185,.034]],0x0a1b25,1,16);
 }
 for(const i of model===0?[2,5,8]:stealth?[6]:[2,6]){
  const row=glass[i];
  for(let j=-12;j<12;j++)pipe(arch(row,j*Math.PI/24),arch(row,(j+1)*Math.PI/24),.028,stealth?0x867352:0x465160);
 }
 if(!stealth)lathe(0,delta?[[-3.32,.923,.325,.313],[-1.57,.952,.496,.345],[.73,.879,.433,.238],[3.63,.632,.303,.139],[5.48,.501,.217,.153]]:[[-1.94,.894,.385,.391],[-.54,.889,.515,.307],[1.24,.723,.468,.216],[3.83,.531,.334,.155],[5.23,.369,.187,.084]],skin);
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
  for(const [v,offset,col] of stealth?[[.062,.002,0xa5a9a8]]:[[.032,.008,alloy],[.006,.002,dark]]){
   grid(stations.map(x=>[at(x,offset),at(x,v)].map(([X,y,z])=>[X,y+.006,z])),col,1);
  }
  for(const [d,w,col] of (stealth?[[0,.3,0x9da1a3]]:[[0,.074,alloy]])){
   grid(steps.map(k=>[at(span-d,k),at(span-d-w,k)].map(([X,y,z])=>[X,y+.016,z])),col,1);
  }
  for(let j=0;j<3;j++){
   const a=2.7+j*1.50,b=Math.min(span-.34,a+1.43);
   const seam=(x,off)=>{const [,front,rear]=outline(model,x);const p=at(x,1-off/(rear-front));p[1]+=.017;return p};
   pipe(seam(a,.89),seam(b,.56),.018,dark);
   pipe(seam(a,.17),seam(a,.89),.016,dark);
   for(let i=0;i<3;i++)pipe(seam(a+.071+i*.063,.73),seam(a+.071+i*.063,.55),.013,alloy);
  }
  // Fuselage shoulder, paired engine fairings and air ducts.
  const x=side*nx;
  if(!stealth)lathe(x,delta?[[-4.27,-.205,.54,.42],[-3.2,-.11,.898,.684],[-1.67,-.064,.971,.737],[1.7,-.037,.965,.768],[3.72,.021,.903,.774],[ext-1.33,.015,.834,.751]]:
   [[-3.59,-.37,.53,.47],[-2.46,-.24,.862,.784],[-.02,-.172,.931,.819],[2.97,.017,.872,.795],[4.69,.018,.843,.761],[ext-1.3,.015,.812,.738]],skin);
  const lip=delta?Array.from({length:17},(_,j)=>{
   const a=Math.PI*j/16;return pt(.83+1.07*Math.sin(a),-.172+.664*Math.cos(a),-4.94+.689*Math.sin(a));
  }):stealth?[pt(1.14,.42,-5.01),pt(2.67,.212,-4.16),pt(2.03,-1.24,-3.64),pt(1.124,-1.25,-4.37)]:
    [pt(.71,.143,-4.26),pt(1.96,.115,-3.95),pt(1.57,-1.04,-3.58),pt(.826,-1.03,-3.96)];
  const duct=lip.map(([a,b,z])=>[a,b,z+1.31]);
  if(delta)grid([lip,duct],skin,1,true);
  else{
   const aft=stealth?[pt(1,.68,-.67),pt(2.38,.21,-.67),pt(2.01,-1.07,-.67),pt(.86,-1.07,-.67)]:
    [pt(.65,.33,-.78),pt(1.73,.1,-.78),pt(1.62,-.66,-.78),pt(.72,-.85,-.78)];
   grid([lip,duct,aft],skin,1,true);
   const rail=stealth?[[1.16,.42,-5.01],[2.67,.212,-4.16],[2.72,.16,-2.98]]:
    [[.78,.25,-5.47],[1.61,.14,-4.23],[1.96,.115,-3.95],[2.05,.066,-2.6]];
   grid(rail.map(([w,h,z])=>[pt(w*.76,h+.15,z),pt(w,h,z),pt(w,.016,z)]),skin,1);
  }
  const inner=lip.map(([a,b,z])=>[a*.9+.14*side,b*.82-.023,z+.14]);
  grid([lip,inner],0x485461,1,true);
  for(let j=0;j<lip.length;j++){
   const k=(j+1)%lip.length;
   pipe(lip[j],lip[k],.034,alloy);
   quad(inner[j],inner[k],pt(1.34,-.18,-3.74),pt(1.34,-.18,-3.74),0x080f18);
  }
  if(stealth){
   // Raised engine shoulders merge into the wide, flat dorsal surface.
   const deck=[[1.19,1.06,-1.53],[1.36,1.19,.77],[1.38,1.17,2.86],[1.3,.98,4.85],[1.02,.74,5.65],[.95,.39,6.13]];
   grid([[-3.32,1.03,2.31,-1.23],[-1,1,2.42,-1.14],[3,.94,2.23,-.91],[5,.48,2.11,-.55]].map(([z,l,r,y])=>[pt(l,0,z),pt(l,y,z),pt(r-.43,y,z),pt(r,-.31,z),pt(r,.07,z)]),skin);
   grid([[-8.95,.94,.04],[-7.33,1.14,.13],[-5.18,1.42,.31],[-4.16,2.67,.212],[-2.98,2.72,.16]].map(([z,w,y])=>[pt(w-.18,y+.126,z),pt(w,y,z),pt(w,-.01,z)]),0x949598,1);
   
   grid(deck.map(([w,h,z])=>[pt(Math.max(0,nx-w),h*.72,z),pt(nx-w*.47,h*.974,z),pt(nx,h,z),pt(nx+w*.46,h*.953,z),pt(nx+w,.13,z)]),skin);
   quad(pt(1.09,.36,-5.11),pt(2.69,.16,-4.17),pt(2.69,.24,-3.31),pt(1.09,.64,-3.5),0x92999c);
  }
  if(model===1){
   // F-22 rectangular exhausts, feathered actuator covers and recessed throat.
   const rect=(z,w,h)=>[pt(nx-w,h,z),pt(nx+w,h,z),pt(nx+w,-h,z),pt(nx-w,-h,z)];
   grid([rect(ext-1.64,.81,.73),rect(ext-.94,.94,.55),rect(ext,.94,.342)],0x525866,3,true);
   grid([rect(ext,.94,.342),rect(ext,.86,.274),rect(ext-.65,.72,.262)],0x272931,3,true);
   quad(...rect(ext-.65,.72,.262),dark,3);
   for(const sy of [-1,1])for(let j=0;j<8;j++){
    const a=nx-.934+j*.234,b=a+.218;
    quad(pt(a,.562*sy,ext-.97),pt(b,.562*sy,ext-.97),pt(b,.351*sy,ext+.03),pt(a,.351*sy,ext+.03),j%2?0x81828a:0x636470,3);
   }
  }else{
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
  }
  // Each fin is lofted from its own root, rudder hinge and cap stations.
  if(!delta||side===1){
   const rows=delta?[[0,.58,.28,5.88],[0,1.11,1.04,5.92],[0,3.94,3.62,5.69],[0,4.42,3.98,5.56],[0,4.53,4.16,5.41]]:
    stealth?[[1.84,.39,.62,5.37],[2.18,1.06,1.23,5.15],[3.29,3.21,3.21,4.53],[3.36,3.37,3.38,4.47]]:
    [[1.21,.32,1.33,5.69],[1.49,.94,2.06,5.77],[2.41,3.52,3.87,5.67],[2.44,3.63,3.94,5.59]];
   const fin=(u,v,f=1,offset=0)=>{
    let j=Math.min(Math.floor(u*(rows.length-1)),rows.length-2);
    const [a,b,c,d]=rows[j].map((x,i)=>x+(rows[j+1][i]-x)*(u*(rows.length-1)-j));
    return pt(a+f*((.118-.092*u)*Math.sin(Math.PI*v)**.56+offset),b,c+(d-c)*v);
   };
   for(const f of [-1,1]){
    const skinFin=stealth?0x51565d:skin;
    const e=(u,v)=>fin(u,v,f,.011);
    const us=rows.map((_,j)=>j/(rows.length-1));
    grid(us.map(u=>[0,.09,.26,.5,.75,.9,1].map(v=>fin(u,v,f))),skinFin,1);
    if(!delta){
     grid(us.map(u=>[0,.06].map(v=>e(u,v))),stealth?0x959da3:0x788b9a,1);
     if(!stealth&&f===1)lathe(side*2.43,[[3.79,3.605,.048,.046],[4.02,3.605,.071,.075],[5.58,3.605,.071,.075],[5.8,3.605,.027,.038]],0x3b4655,1,10);
    }
    grid([.925,1].map(u=>[0,.19,.41,.74,1].map(v=>e(u,v))),trim,1);
    for(let i=1;i<us.length;i++)pipe(e(us[i-1],.723),e(us[i],.723),.012,0x394755);
    pipe(e(.312,.73),e(.312,.983),.014,dark);
    if(!hostile){
     // Fine tail codes.
     const bars=stealth?['AEFG','AEFG']:delta?['EF','BC']:['ABDEG','ACDFG'];
     const lines=[[0,0,1,0],[1,0,1,.5],[1,.5,1,1],[0,1,1,1],[0,.5,0,1],[0,0,0,.5],[0,.5,1,.5]];
     bars.forEach((bar,j)=>{for(const c of bar){
      const [a,b,x,y]=lines[c.charCodeAt(0)-65];
      const mark=(r,t)=>fin(.567-.096*t,.239+j*.211+r*.143,f,.025);
      pipe(mark(a,b),mark(x,y),.024,stealth?0xb1b6b6:0x414e5c);
     }});
    }
   }
   if(delta){
    lathe(0,[[4.17,3.947,.073,.078],[4.43,3.947,.126,.111],[5.86,3.947,.101,.107],[5.97,3.947,.024,.047]],0x707881,1);
    lathe(0,[[3.36,.86,.089,.084],[4.06,.853,.268,.218],[5.91,.8,.238,.225],[6.26,.83,.131,.088]],0x67777f,1);
   }
  }
  if(model===2){
   // Swept canards forward of the intakes.
   const canard=(u,v,y)=>pt(.96+u*2.67,.49+u*.19+y,-4.49+2.18*u+(2.11-1.56*u)*v);
   for(const sign of [-1,1])grid([0,.56,1].map(u=>[0,.14,.39,.76,1].map(v=>canard(u,v,sign*(.009+.066*Math.sin(v*Math.PI))))),skin);
   pipe(canard(0,0,0),canard(1,0,0),.026,alloy);
   if(side===1){
    pipe(pt(.68,.46,-6.23),pt(1.12,.9,-6.79),.059,alloy);
    pipe(pt(1.12,.9,-6.79),pt(1.12,.92,-7.52),.064,dark);
   }
  }else{
   const tailRows=stealth?[[1.72,3.9,8.31],[2.48,4.42,8.32],[4.93,6.87,7.4],[5.19,7.13,7.18]]:
    [[1.37,4.01,7.94],[1.89,4.22,7.94],[4.22,5.94,7.23],[4.47,6.16,6.94]];
   for(const face of [-1,1]){
    const surface=(r,v)=>{const [a,b,c]=r;return pt(a,-.035-(stealth?.01:.117)*(a-1.4)+face*(.022+.079*Math.sin(v*3.14)),b+v*(c-b))};
    grid(tailRows.map(r=>[0,.08,.33,.72,.92,1].map(v=>surface(r,v))),skin);
    const panel=(r,v)=>{const q=surface(r,v);q[1]+=.012*face;return q};
    for(let j=1;j<tailRows.length;j++)for(const v of [.14,.79])pipe(panel(tailRows[j-1],v),panel(tailRows[j],v),.013,0x434e57);
    grid(tailRows.map(r=>[0,.046].map(v=>{const q=surface(r,v);q[1]+=.006*face;return q})),stealth?0xa4a9aa:alloy,1);
   }
  }
  if(model!==1){
   const z=tips[model]-.78;
   pipe(pt(span,0,z-1.12),pt(span,0,z+1.19),.083,dark,1,10);
  }
  // Recessed ports leave the leading edge unobstructed.
  if(!delta){
   // Root fairings and trailing-edge actuator housings.
   if(!stealth){
    lathe(side*1.28,[[.82,.36,.016,.018],[2.33,.455,.284,.24],[4.87,.449,.265,.195],[5.98,.24,.03,.035]],skin,1,14);
    for(const a of [2.58,4.1,5.64]){
     const z=outline(model,a)[2];
     lathe(side*a,[[z-1.53,-.08,.035,.025],[z-.44,-.12,.103,.13],[z+.11,-.095,.045,.061]],alloy,1,10);
    }
   }else{
    grid(stations.filter(x=>x>=2.72).map(x=>[.01,.19].map(d=>{const [,a,b]=outline(model,x);const q=at(x,1-d/(b-a));q[1]+=.013;return q})),0xb3b4ae,1);
   }
  }
  const [gx,gy,gz]=ports[model];
  pipe(pt(gx,gy,gz),pt(gx,gy,gz+.465),.064,dark,1,10);
  if(!hostile){
   for(let j=1;j<glass.length;j++){
    const rail=([z,y,w])=>pt(w,y+.006,z);
    pipe(rail(glass[j-1]),rail(glass[j]),.036,stealth?0x8e8983:0x41505d);
   }
   if(!stealth){
    const badge=delta?[5.46,3.02]:[4.34,1.37];
    const [cx,cz]=badge;
    const decal=(a,r,up)=>{
     const px=cx+r*Math.sin(a),pz=cz+r*Math.cos(a);
     const [,lo,hi]=outline(model,px),p=at(px,(pz-lo)/(hi-lo));
     p[1]+=.024+up;return p;
    };
    for(const [r,col,h] of (delta?[[.403,0xbb3337,.0],[.284,0xf2eee4,.004],[.149,0x214780,.007]]:[[.336,0x37495a,0],[.248,0xc4ccd5,.005],[.165,0x475869,.01]]))
     grid([.001,r].map(t=>Array.from({length:26},(_,j)=>decal(j*Math.PI/13,t,h))),col,1,true);
    if(delta){
     // Slender underwing ferry tanks.
     lathe(side*2.72,[[-2.04,-.76,.02,.02],[-1.36,-.76,.319,.29],[-.45,-.76,.422,.41],[2.13,-.76,.439,.418],[3.42,-.76,.357,.339],[4.72,-.76,.059,.058]],0x828e99,1,18);
     pipe(pt(2.72,-.13,.63),pt(2.72,-.54,.63),.17,dark);
    }else{
     pipe(pt(5.2,.083,.382),pt(5.2,.081,3.01),.017,0x455562);
     for(let j=0;j<5;j++)pipe(pt(5.13,.108,.68+j*.416),pt(5.27,.108,.68+j*.416),.024,alloy);
    }
   }else{
    // Low-visibility bars and star.
    const ink=(x,z)=>{const [,a,b]=outline(model,x);let p=at(x,(z-a)/(b-a));p[1]+=.035;return p};
    const disc=(a,r)=>ink(5.62+Math.sin(a)*r,2.24+Math.cos(a)*r);
    grid([.001,.369].map(r=>Array.from({length:24},(_,i)=>disc(i*Math.PI/12,r))),0x3e4c59,1,true);
    for(let i=0;i<10;i++){
     const r=i=>disc(Math.PI+i*Math.PI/5,i%2?.123:.309);
     quad(disc(0,.01),r(i),r(i+1),disc(0,.01),0xb9c1c1);
    }
    for(const d of [-1,1])pipe(ink(5.62+d*.32,2.24),ink(5.62+d*.78,2.24),.066,0x96a3a9);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(clr,3));
 g.setAttribute('part',new T.Float32BufferAttribute(kind,1));
 g.setIndex(index);
 // Retain the unscaled atlas coordinates so the engraved seams follow each wing.
 g.setAttribute('draft',g.attributes.position.clone());
 g.computeBoundingBox();
 const {span:width,height,length}=types[model];
 const scale=new V(width,height,length).divide(g.boundingBox.getSize(new V()));
 cover.scale(...scale.toArray());g.cover=cover;
 g.scale(...scale.toArray());g.userData.scale=scale.toArray();
 g.computeVertexNormals();return g;
}
export function buildJet(hostile,model,finish,flare){
 const key=hostile?'foe'+model:model;
 if(!cache.has(key))cache.set(key,{geometry:builder(model,hostile),material:finish(etching(model),model),glass:new T.MeshPhongMaterial({color:[0x203748,0x9e651e,0x425b70][model],transparent:true,opacity:model===1?.62:model===0?.54:.43,depthWrite:false,side:T.DoubleSide,shininess:110,specular:0xffeedc})});
 const {geometry,material}=cache.get(key),group=new T.Group(),body=new T.Mesh(geometry,material);
 group.userData.model=model;group.add(body);
 const canopy=new T.Mesh(geometry.cover,cache.get(key).glass);canopy.renderOrder=1;group.add(canopy);
 const scale=new V(...geometry.userData.scale);
 group.userData.scale=scale.toArray();
 group.userData.tip=new V(spans[model],.055,tips[model]).multiply(scale).toArray();
 body.castShadow=true;body.receiveShadow=true;
 for(const s of [-1,1]){
  const port=new T.Group();port.name='port'+s;port.position.set(...ports[model]).multiply(new V(s,1,1)).multiply(scale);group.add(port);
  if(!hostile){
   const lamp=flare(s>0?0x38ffbc:0xff3944,.52);
   lamp.position.set(s*(spans[model]-.035),.096,tips[model]-.18).multiply(scale);group.add(lamp);
  }
 }
 return group;
}
