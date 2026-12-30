// Local test doubles only. No contact with the public signalling service.
import {registerHooks} from 'node:module';
import {EventEmitter} from 'node:events';
import assert from 'node:assert/strict';
import {Room} from '../room.js';
class Link extends EventEmitter{
 open=true; serialization='raw'; sent=[];
 send(s){this.sent.push(JSON.parse(s))}
 close(){this.open=false;this.emit('close')}
 receive(packet){this.emit('data',JSON.stringify(packet))}
}
globalThis.TestPeer=class extends EventEmitter{
 constructor(id){super();this.id=id}
 connect(id){this.address=id;return new Link()}
 destroy(){}
};
registerHooks({resolve(name,ctx,next){
 if(name==='./peer.lib.js')return {shortCircuit:true,url:'data:text/javascript,export const Peer=globalThis.TestPeer'};
 return next(name,ctx);
}});
const opts={max:2,mode:'combat',jet:0,map:1};
const events={lobby(){},load(){},go(){},fail:assert.fail};
const host=new Room(events),guest=new Room(events);
await host.connect(opts);host.peer.emit('open');
assert.equal(host.code.length,16);
assert.ok(!host.peer.id.includes(host.code));
const attach=()=>{const l=new Link();host.peer.emit('connection',l);return l};
for(const raw of ['','x'.repeat(1025),'{}']){
 const link=attach();link.emit('data',raw);assert.ok(!link.open);
}
let denied=attach();denied.receive({kind:'join',key:'',jet:1});assert.ok(!denied.open);
assert.equal(host.pilots.length,1);
await guest.connect({...opts,jet:2},host.code);guest.peer.emit('open');
assert.equal(guest.peer.address,host.peer.id);
const link=attach(),up=guest.uplink;
up.emit('open');link.receive(up.sent.shift());
const deliver=()=>{while(link.sent.length)up.receive(link.sent.shift())};
deliver();assert.deepEqual(guest.pilots,host.pilots);assert.equal(guest.id,1);
guest.accept({kind:'list',pilots:[{id:1,jet:0},{id:1,jet:1}]});
assert.deepEqual(guest.pilots,host.pilots);
host.launch();deliver();host.send({kind:'ready'});guest.send({kind:'ready'});
link.receive(up.sent.shift());deliver();assert.equal(guest.phase,'playing');
const frame=[0,255,1,0,0,0,218,100,0,0,6];
link.receive({seq:2,kind:'frame',data:[...frame.slice(0,10),7]});
assert.equal(host.states.size,0);
link.receive({seq:3,kind:'frame',data:frame});assert.deepEqual(host.states.get(1).data,frame);
link.receive({seq:3,kind:'flare'});assert.equal(host.signals.length,0);
link.receive({seq:4,kind:'hit',to:0,damage:101});assert.equal(host.damage,undefined);
for(let i=5;i<100&&link.open;i++)link.receive({seq:i,kind:'flare'});
assert.ok(!link.open);assert.ok(host.signals.length<=32);
host.close();guest.close();console.log('Room checks passed');
