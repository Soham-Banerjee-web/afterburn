// Host-and-spoke WebRTC. Signalling is contacted only after Create or Join.
const prefix='afterburn-bay12-';
const validJet=i=>[0,1,2].includes(i);
const validId=i=>Number.isInteger(i)&&i>=0&&i<10;
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),i=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[i%32]).join('');
const validSetup=s=>s&&validJet(s.jet)&&[2,4,10].includes(s.max)&&[0,1,2,3].includes(s.map)&&['race','free','combat'].includes(s.mode);
const validCode=s=>typeof s==='string'&&/^[A-HJ-NP-Z2-9]{16}$/.test(s);
const record=p=>p!==null&&typeof p==='object'&&!Array.isArray(p);
function limit(rate){
 let credit=rate*2,last=performance.now();
 return ()=>{
  const now=performance.now();
  credit=Math.min(rate*2,credit+(now-last)*rate/1000);last=now;
  if(credit<1)return false;
  credit--;return true;
 };
}
// Raw channels let us bound messages before decoding JSON.
function listen(link,rate,receive){
 const allowed=limit(rate);
 link.on('data',raw=>{
  if(!allowed()||typeof raw!=='string'||raw.length>1024)return link.close();
  let p;
  try{p=JSON.parse(raw)}catch{return link.close()}
  if(!record(p)||typeof p.kind!=='string')return link.close();
  receive(p);
 });
}
function transmit(link,p){
 if(!link?.open)return;
 if(link.bufferSize>64||link.dataChannel?.bufferedAmount>262144)return link.close();
 try{link.send(JSON.stringify(p))}catch{link.close()}
}
export class Room {
 constructor(events){
  this.pending=new Set();this.admit=limit(6);this.signals=[];this.seq=0;this.last=0;this.serial=0;this.events=events;this.links=new Map();this.pilots=[];this.ready=new Set();
  this.phase='connecting';this.states=new Map();this.dead=new Set();this.finished=new Set();
 }
 async connect(options,key=''){
  if(!validSetup(options)||(key!==''&&!validCode(key)))return this.fail('Invalid room settings.');
  this.host=!key;this.code=key||code();this.setup=options;
  this.timeout=setTimeout(()=>this.fail('Connection timed out. Check the code or try a different network.'),22000);
  try{
   // Publish a digest as the signalling address. Check the invitation on the data channel.
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(prefix+this.code));
   const address=prefix+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
   const {Peer}=await import('./peer.lib.js');
   if(this.closed)return;
   const peer=this.peer=new Peer(this.host?address:prefix+code(),{debug:0,secure:true});
   peer.on('error',e=>{
    if(this.closed)return;
    if(this.phase==='playing'&&e.type==='network')return;
    if(this.host&&this.phase!=='connecting'&&e.type==='webrtc')return;
    this.fail(e.type==='peer-unavailable'?'Room not found. Check the code and ask the host to stay online.':'Room service unavailable. Try a different network or fly solo.');
   });
   peer.on('call',call=>call.close());
   peer.on('open',()=>{
    if(this.closed||this.phase!=='connecting'||this.uplink)return;
    if(this.host){
     this.id=0;this.pilots=[{id:0,jet:options.jet}];this.phase='lobby';this.lobby();
    }else{
     const link=peer.connect(address,{reliable:true,serialization:'raw'});
     this.uplink=link;
     link.on('open',()=>transmit(link,{kind:'join',key,jet:options.jet}));
     listen(link,340,packet=>{
      if(packet.kind!=='welcome'&&packet.kind!=='denied'){
       if(!Number.isSafeInteger(packet.serial)||packet.serial<=this.last)return;
       this.last=packet.serial;
      }
      this.accept(packet);
     });
     link.on('close',()=>this.fail('The host closed the room.'));
     link.on('error',()=>this.fail('Lost contact with the host.'));
    }
   });
   peer.on('connection',link=>{
    if(!this.host||this.closed||this.phase!=='lobby'||link.serialization!=='raw'||this.pending.size>=12||!this.admit()){link.close();return}
    this.pending.add(link);
    let id=null,seen=0,ended=false;
    const timer=setTimeout(()=>{this.pending.delete(link);link.close()},10000);
    listen(link,32,packet=>{
     if(ended||this.closed)return;
     if(id===null){
      clearTimeout(timer);
      if(!this.pending.delete(link)||packet.kind!=='join'||packet.key!==this.code||!validJet(packet.jet))return link.close();
      if(this.phase!=='lobby'||this.pilots.length>=options.max){
       ended=true;transmit(link,{kind:'denied'});setTimeout(()=>link.close(),500);return;
      }
      id=1;while(this.links.has(id))id++;
      this.links.set(id,link);this.pilots.push({id,jet:packet.jet});
      transmit(link,{kind:'welcome',id,setup:options});this.lobby();return;
     }
     if(!Number.isSafeInteger(packet.seq)||packet.seq<=seen)return;
     seen=packet.seq;this.route(id,packet);
    });
    const left=()=>{
     ended=true;clearTimeout(timer);this.pending.delete(link);
     if(id===null||this.links.get(id)!==link||this.closed)return;
     this.links.delete(id);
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
  for(const link of this.links.values())transmit(link,msg);
  this.accept(msg);
 }
 accept(msg){
  if(this.closed||!msg)return;
  const s=msg.setup;
  if(msg.kind==='denied')return this.fail('Room full or already flying.');
  if(msg.kind==='welcome'&&!this.host&&this.phase==='connecting'&&validSetup(s)&&validId(msg.id)&&msg.id>0&&msg.id<s.max){
   this.id=msg.id;this.setup={jet:s.jet,map:s.map,max:s.max,mode:s.mode};this.phase='lobby';
  }else if(msg.kind==='list'&&this.phase==='lobby'){
   const a=msg.pilots;
   if(!Array.isArray(a)||a.length>this.setup.max||!a.every(p=>record(p)&&validId(p.id)&&p.id<this.setup.max&&validJet(p.jet))||
      new Set(a.map(p=>p.id)).size!==a.length||!a.some(p=>p.id===0)||!a.some(p=>p.id===this.id))return;
   clearTimeout(this.timeout);this.pilots=a.map(({id,jet})=>({id,jet}));this.events.lobby(this);
  }else if(msg.kind==='load'&&this.phase==='lobby'&&this.pilots.length>1){
   this.phase='preparing';this.events.load(this);
   this.timeout=setTimeout(()=>this.fail('A pilot could not load the level. Please reconnect.'),90000);
  }else if(msg.kind==='go'&&this.phase==='preparing'){
   clearTimeout(this.timeout);this.phase='playing';this.events.go(this);
  }else if(this.phase==='playing'&&validId(msg.id)&&this.pilots.some(p=>p.id===msg.id)){
   if(msg.kind==='frame'&&msg.id!==this.id&&validFrame(msg.data))this.states.set(msg.id,{data:msg.data,at:performance.now()});
   if(msg.id!==this.id&&this.signals.length<32&&(msg.kind==='flare'||msg.kind==='launch'&&msg.to===this.id))this.signals.push(msg);
   if(msg.kind==='out')this.dead.add(msg.id);
   if(msg.kind==='winner')this.winner=msg.id;
   if(msg.kind==='hit'&&this.setup.mode==='combat'&&msg.id!==this.id&&msg.to===this.id&&[20,55].includes(msg.damage))this.damage=Math.min(100,(this.damage||0)+msg.damage);
   if(msg.kind==='finish')this.finished.add(msg.id);
  }
 }
 launch(){if(this.host&&this.phase==='lobby'&&this.pilots.length>1)this.emit({kind:'load'})}
 send(packet){
  if(this.closed)return;
  if(this.host)this.route(0,packet);
  else if(this.uplink?.open)transmit(this.uplink,{...packet,seq:++this.seq});
 }
 route(id,p){
  if(!this.host||this.closed||!this.pilots.some(a=>a.id===id))return;
  if((p.kind==='hit'||p.kind==='launch')&&(!this.pilots.some(a=>a.id===p.to)||this.dead.has(p.to)))return;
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
  this.pending.clear();this.links.clear();this.states.clear();this.signals.length=0;this.code='';
 }
}
function validFrame(a){
 return Array.isArray(a)&&a.length===11&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<1e7)
  &&a[1]>=-20&&a[1]<=5101&&a[6]>=0&&a[6]<=425&&a[7]>=0&&a[7]<=100
  &&Number.isInteger(a[8])&&a[8]>=0&&a[8]<=9&&Number.isInteger(a[9])&&a[9]>=0
  &&Number.isInteger(a[10])&&a[10]>=0&&a[10]<=6;
}
