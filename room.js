// Host-and-spoke WebRTC. Signalling is contacted only after Create or Join.
const prefix='afterburn-bay9-';
const validJet=i=>[0,1,2].includes(i);
const validId=i=>Number.isInteger(i)&&i>=0&&i<10;
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),i=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[i%32]).join('');
export class Room {
 constructor(events){
  this.signals=[];this.seq=0;this.last=0;this.serial=0;this.events=events;this.links=new Map();this.pilots=[];this.ready=new Set();
  this.phase='connecting';this.states=new Map();this.dead=new Set();this.finished=new Set();
 }
 async connect(options,key=''){
  this.host=!key;this.code=key||code();this.setup=options;
  this.timeout=setTimeout(()=>this.fail('Connection timed out. Check the code or try a different network.'),22000);
  try{
   const {Peer}=await import('./peer.lib.js');
   if(this.closed)return;
   const peer=this.peer=new Peer(prefix+(this.host?this.code:this.code+'-'+code()),{debug:0});
   peer.on('error',e=>{
    if(this.closed)return;
    if(this.phase==='playing'&&e.type==='network')return;
    if(this.host&&this.phase!=='connecting'&&e.type==='webrtc')return;
    this.fail(e.type==='peer-unavailable'?'Room not found. Check the code and ask the host to stay online.':'Room service unavailable. Try a different network or fly solo.');
   });
   peer.on('open',()=>{
    if(this.host){
     this.id=0;this.pilots=[{id:0,jet:options.jet}];this.phase='lobby';this.lobby();
    }else{
     const link=peer.connect(prefix+key,{reliable:true,serialization:'json'});
     this.uplink=link;
     link.on('open',()=>link.send({kind:'join',jet:options.jet}));
     link.on('data',packet=>{
      if(packet?.serial&&packet.serial<=this.last)return;
      if(packet?.serial)this.last=packet.serial;
      this.accept(packet);
     });
     link.on('close',()=>this.fail('The host closed the room.'));
     link.on('error',()=>this.fail('Lost contact with the host.'));
    }
   });
   peer.on('connection',link=>{
    if(!this.host){link.close();return}
    let id=null,seen=0;
    link.on('data',packet=>{
     if(!packet||this.closed)return;
     if(id===null){
      if(packet.kind!=='join'||!validJet(packet.jet))return;
      if(this.phase!=='lobby'||this.pilots.length>=options.max){
       link.send({kind:'denied'});setTimeout(()=>link.close(),500);return;
      }
      id=1;while(this.links.has(id))id++;
      this.links.set(id,link);this.pilots.push({id,jet:packet.jet});
      link.send({kind:'welcome',id,setup:options});this.lobby();return;
     }
     if(!Number.isSafeInteger(packet.seq)||packet.seq<=seen)return;
     seen=packet.seq;this.route(id,packet);
    });
    const left=()=>{
     if(id===null||!this.links.delete(id)||this.closed)return;
     this.pilots=this.pilots.filter(p=>p.id!==id);
     if(this.phase==='lobby')this.lobby();
     else if(this.phase==='preparing')this.fail('A pilot left during launch. Please create a new room.');
     else if(this.phase==='playing'){
      this.emit({kind:'out',id});this.checkWinner();
     }
    };
    link.on('close',left);link.on('error',left);
   });
  }catch{this.fail('Cannot open a WebRTC room on this browser.')}
 }
 lobby(){this.emit({kind:'list',pilots:this.pilots})}
 emit(msg){
  msg.serial=++this.serial;
  for(const link of this.links.values())if(link.open)link.send(msg);
  this.accept(msg);
 }
 accept(msg){
  if(this.closed||!msg)return;
  const s=msg.setup;
  if(msg.kind==='denied')return this.fail('Room full or already flying.');
  if(msg.kind==='welcome'&&!this.host&&s&&validId(msg.id)&&[2,4,10].includes(s.max)&&[0,1,2,3].includes(s.map)&&['race','free','combat'].includes(s.mode)){
   this.id=msg.id;this.setup=s;this.phase='lobby';
  }else if(msg.kind==='list'&&this.phase==='lobby'&&Array.isArray(msg.pilots)&&msg.pilots.length<=10&&msg.pilots.every(p=>p&&validId(p.id)&&validJet(p.jet))){
   clearTimeout(this.timeout);this.pilots=msg.pilots;this.events.lobby(this);
  }else if(msg.kind==='load'&&this.phase==='lobby'){
   this.phase='preparing';this.events.load(this);
   this.timeout=setTimeout(()=>this.fail('A pilot could not load the level. Please reconnect.'),90000);
  }else if(msg.kind==='go'&&this.phase==='preparing'){
   clearTimeout(this.timeout);this.phase='playing';this.events.go(this);
  }else if(this.phase==='playing'&&validId(msg.id)){
   if(msg.kind==='frame'&&msg.id!==this.id&&validFrame(msg.data))this.states.set(msg.id,{data:msg.data,at:performance.now()});
   if(msg.id!==this.id&&this.signals.length<32&&(msg.kind==='flare'||msg.kind==='launch'&&msg.to===this.id))this.signals.push(msg);
   if(msg.kind==='out')this.dead.add(msg.id);
   if(msg.kind==='winner')this.winner=msg.id;
   if(msg.kind==='hit'&&msg.to===this.id&&[20,55].includes(msg.damage))this.damage=(this.damage||0)+msg.damage;
   if(msg.kind==='finish')this.finished.add(msg.id);
  }
 }
 launch(){if(this.host&&this.phase==='lobby'&&this.pilots.length>1)this.emit({kind:'load'})}
 send(packet){
  if(this.closed)return;
  if(this.host)this.route(0,packet);
  else if(this.uplink?.open)this.uplink.send({...packet,seq:++this.seq});
 }
 route(id,p){
  if(p.kind==='ready'&&this.phase==='preparing'){
   this.ready.add(id);
   if(this.pilots.every(a=>this.ready.has(a.id)))this.emit({kind:'go'});
   return;
  }
  if(this.phase!=='playing'||this.dead.has(id))return;
  if(p.kind==='frame'&&validFrame(p.data)){
   this.emit({kind:'frame',id,data:p.data});
  }else if(p.kind==='flare'){
   this.emit({kind:'flare',id});
  }else if(p.kind==='launch'&&this.setup.mode==='combat'&&validId(p.to)&&p.to!==id){
   this.emit({kind:'launch',id,to:p.to});
  }else if(p.kind==='hit'&&this.setup.mode==='combat'&&validId(p.to)&&p.to!==id&&[20,55].includes(p.damage)){
   this.emit({kind:'hit',id,to:p.to,damage:p.damage});
  }else if(p.kind==='out'){
   this.emit({kind:'out',id});this.checkWinner();
  }else if(p.kind==='finish'&&this.setup.mode==='race'&&!this.finished.has(id)){
   this.emit({kind:'finish',id});
   if(this.winner===undefined)this.emit({kind:'winner',id});
  }
 }
 checkWinner(){
  const alive=this.pilots.filter(p=>!this.dead.has(p.id));
  if(this.setup.mode==='combat'&&alive.length===1&&this.winner===undefined)this.emit({kind:'winner',id:alive[0].id});
 }
 fail(reason){if(this.closed)return;this.close();this.events.fail(reason)}
 close(){
  this.closed=true;clearTimeout(this.timeout);this.peer?.destroy();
 }
}
function validFrame(a){return Array.isArray(a)&&a.length===11&&Number.isInteger(a[10])&&a[10]>=0&&a[10]<=6&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<1e7)}
