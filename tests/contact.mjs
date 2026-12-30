import assert from 'node:assert/strict';
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},createImageData:()=>({data:new Uint8Array(131072)}),putImageData(){}})})};
const {Flight}=await import('../flight.js');
const dt=1/60;
const fresh=()=>({x:0,y:0,keys:new Set()});
const make=(map=0,jet=0)=>new Flight({getContext:k=>k==='2d'?{}:null},{fx(){}},true,map,jet);
const {Vector3:V, Quaternion:Q}=await import('../three.lib.js');
const identity=new Q();
let checks=0;
function check(g,a,b,expected,label,q=identity){
 const from=new V(...a),to=new V(...b);
 assert.equal(g.contact(from,to,q),expected,label);
 checks++;
}
for(let map=0;map<4;map++){
 const g=make(map,map%3);
 g.start(true);
 check(g,[0,295,-1720],[0,295,-1840],false,'open approach');
 // Test real faces of each district, moving vehicle, rock group and rotor
 // with independent offsets. Also test the repeated world tile.
 for(const offset of [0,36000]){
  g.world.update(new V(offset,300,0),7.3);
  g.scene.traverse(m=>{
   if(!m.userData.bay||!m.parent.visible||m.parent.parent!==g.scene||m.parent===g.player||!m.visible||m.parent===g.course.group||!m.parent.isGroup)return;
   m.updateWorldMatrix(true,false);
   const geo=m.geometry;
   for(let i=0;i<geo.index.count;i+=3*Math.max(1,Math.floor(geo.index.count/27))){
    const p=new V();
    for(let j=0;j<3;j++)p.add(new V().fromBufferAttribute(geo.attributes.position,geo.index.getX(i+j)));
    p.multiplyScalar(1/3).applyMatrix4(m.matrixWorld);
    check(g,p.toArray(),p.toArray(),true,'surface on map '+map+' at '+p.toArray()+' index '+i+' count '+geo.index.count+' parent '+m.parent.id+' player '+g.player.id);
   }
  });
 }
 g.world.update(new V(0,300,0),0);
 if(map===0){
  check(g,[0,44,-3430],[0,44,-3550],false,'below bridge');
  check(g,[0,52,-3490],[0,87,-3490],true,'bridge underside',new Q().setFromAxisAngle(new V(1,0,0),Math.PI/2));
  check(g,[0,90,-3430],[0,90,-3550],true,'through bridge');
  check(g,[0,520,-1770],[0,520,-1860],true,'arch rim');
  // Outermost cable runs from (267,264) to (42,95).
  check(g,[154.5,179.5,-3440],[154.5,179.5,-3520],true,'cable at speed');
  check(g,[141,179.5,-3440],[141,179.5,-3520],false,'clear of cable');
  check(g,[148.5,179.5,-3440],[148.5,179.5,-3520],true,'wing clips cable');
  g.p.set(154.5,179.5,-3452);
  for(let i=0;i<10&&!g.crash;i++)g.tick(dt,fresh());
  assert.equal(g.finish,'Structure impact');
 }
 if(map===2){
  check(g,[-360,24,-1390],[-360,24,-1550],true,'stern');
  check(g,[570,151,-800],[570,151,-933],true,'tower');
  check(g,[570,10,-800],[570,10,-933],true,'float');
 }
 g.start(false,true);
 const {x,y,z}=g.course.path[0];
 check(g,[x,y,z+40],[x,y,z-40],false,'gate centre');
 check(g,[x+154,y,z+40],[x+154,y,z-40],true,'gate frame');
 console.log('map',map,'passed',checks);
}
