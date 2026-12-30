import {types} from './airframe.js';
import {capacity} from './stores.js';
import {planes,zones} from './regions.js';
import {Room} from './room.js';
import {Flight} from './flight.js';
import {hud} from './hud.js';
import {AudioBus} from './effects.js';
if(window.top!==window.self){
 document.body.replaceChildren('Open Afterburn in its own tab to play.');
 throw new Error('Embedded play disabled');
}
const $=id=>document.getElementById(id),sound=new AudioBus();
const canvas=$('hud'),ctx=canvas.getContext('2d');
let frameID=0;
let state='home',game,free=false,prev=0,best=0,ratio=1,quality=1,slow=0;
const input={x:0,y:0,keys:new Set(),tap:false,rocket:false};
let touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
try{best=Number(localStorage.getItem('afterburn.best'))||0;sound.muted=localStorage.getItem('afterburn.sound')==='off'}catch{}
function record(){
 if(game&&!game.room&&!game.free&&game.score>best){
  best=game.score;
  try{localStorage.setItem('afterburn.best',best)}catch{}
 }
 $('best').textContent=String(best).padStart(6,'0');
}
function audioIcon(){
 const b=$('sound');b.firstElementChild.firstElementChild.setAttribute('href',sound.muted?'#mute':'#audio');
 b.title=sound.muted?'Enable sound':'Mute sound';b.setAttribute('aria-label',b.title);
}
audioIcon();record();
for(let n=0;n<24;n++){
 const el=document.createElement('b');
 el.style.cssText='left:'+Math.random()*86+'%;top:'+(65+Math.random()*50)+'%;animation-delay:-'+Math.random()*9+'s';
 document.querySelector('.sparks').append(el);
}
let map=0,jet=0,racing=false,room=null;
const type=()=>racing?'race':free?'free':'combat';
const modeName=()=>racing?'Gate race':free?'Free flight':'Dogfight';
const aircraft=['Balanced  •  341 m/s','Interceptor  •  375 m/s','Agile  •  320 m/s'];
function mode(f,r=false){
 free=f;racing=r;
 for(const [id,on] of [['combat',!free],['explore',free&&!racing],['race',racing]])$(id).setAttribute('aria-pressed',String(on));
 $('desc').textContent=racing?'Clear nine gates in order. Miss a gate and lose 2 s.':free?'Explore the landscape with unlimited flight time.':'Eliminate three waves of enemy fighters.';
 $('zone').textContent=zones[map];$('aircraft').textContent=types[jet].short;
 document.querySelector('.art').style.backgroundImage='url(art/'+map+'.webp)';
}
$('combat').onclick=()=>mode(false);$('explore').onclick=()=>mode(true);$('race').onclick=()=>mode(true,true);
function picker(world){
 state='picker';
 const names=world?zones:planes;
 const tag=world?['Neon harbour','Floating islands','Open ocean','Rainforest canyon']:aircraft;
 const cards=names.map((name,i)=>world?'<button class="option" aria-pressed="'+((world?map:jet)===i)+'" data-i="'+i+'"><span>'+name+'</span><small>'+tag[i]+'</small></button>':
  '<button class="option aircraft" aria-pressed="'+(jet===i)+'" data-i="'+i+'"><img alt="" src="views/jet'+i+'.webp?v=12"><div><small>'+tag[i]+'</small><span>'+name+'</span><small>'+types[i].length.toFixed(1)+' m long · '+types[i].span+' m span</small></div></button>').join('');
 modal('Flight setup',world?'World':'Aircraft','<div class="'+(world?'selects':'hangar')+'">'+cards+'</div>',[['Back',home]]);
 document.querySelectorAll('.option').forEach(b=>{
  if(world)b.style.backgroundImage='linear-gradient(0deg,#031128 5%,#02112c24),url(art/'+b.dataset.i+'.webp)';

  b.onclick=()=>{if(world)map=Number(b.dataset.i);else jet=Number(b.dataset.i);mode(free,racing);home()};
 });
}
$('selectWorld').onclick=()=>picker(true);$('selectJet').onclick=()=>picker(false);
mode(false);
function leave(){
 room?.close();room=null;home();
}
function online(){
 state='options';
 modal('Multiplayer','Friends',rows([['Mode',modeName()],['World',zones[map]],['Aircraft',planes[jet]]])+
  '<label class="roomline">Room size<select id="slots"><option value="2">2 pilots</option><option value="4">4 pilots</option><option value="10">10 pilots</option></select></label>'+
  '<label class="roomline">Join by code<input id="pin" autocomplete="off" maxlength="16" spellcheck="false" placeholder="16 characters"></label>'+
  '<p class="tip" id="roomhint">Create with your current settings, or enter a friend’s code to join. Keep the host tab open. WebRTC can reveal your IP address to other pilots. Share codes only with trusted friends.</p>',
  [['Create room',()=>connect('')],['Join room',()=>{
   const key=$('pin').value.trim().toUpperCase();
   if(/^[A-HJ-NP-Z2-9]{16}$/.test(key))connect(key);else $('roomhint').textContent='Enter the 16 characters shown in the host lobby.';
  }],['Back',leave]]);
}
$('friends').onclick=online;
function connect(key){
 const slots=Number($('slots').value);
 state='joining';
 modal('Multiplayer','Connecting','Waiting for the room service…',[['Cancel',leave]]);
 room=new Room({
  lobby(r){
   state='lobby';map=r.setup.map;mode(r.setup.mode!=='combat',r.setup.mode==='race');
   const actions=r.host?[['Start flight',()=>r.launch()]]:[];
   actions.push(['Copy code',async()=>{
    try{await navigator.clipboard.writeText(r.code);$('roomnote').textContent='Room code copied.'}catch{$('roomnote').textContent='Share this code  '+r.code}
   }],['Leave',leave]);
   modal(modeName()+' / '+zones[map],r.code,rows([['Pilots',r.pilots.length+' / '+r.setup.max],...r.pilots.map(p=>['Pilot '+(p.id+1)+(p.id===r.id?' · You':''),planes[p.jet]])])+
    '<p class="tip" id="roomnote">'+(r.host?'Share the code above. Start when everyone is here.':'Waiting for the host to start.')+'</p>',actions);
   if(r.host)$('actions').firstChild.disabled=r.pilots.length<2;
  },
  load(){state='home';$('overlay').hidden=true;launch()},
  go(){game.countdown=3;resume()},
  fail(message){
   cancelAnimationFrame(frameID);room=null;home();state='error';
   modal('Multiplayer','Room closed',escapeText(message),[['Retry',online],['Main menu',leave]]);
  }
 });
 room.connect({map,jet,mode:type(),max:slots},key);
}
$('sound').onclick=()=>{
 sound.muted=!sound.muted;audioIcon();
 try{localStorage.setItem('afterburn.sound',sound.muted?'off':'on')}catch{}
 if(!sound.muted){sound.init();if(state==='flight')sound.level(true)}
};
$('screen').hidden=!document.fullscreenEnabled;
$('screen').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('screen').hidden=true}
};
document.addEventListener('fullscreenchange',()=>{
 const full=!!document.fullscreenElement,b=$('screen');
 b.querySelector('use').setAttribute('href',full?'#shrink':'#expand');
 b.title=full?'Exit fullscreen':'Fullscreen';b.setAttribute('aria-label',b.title);resize();
});
function resize(){
 const w=innerWidth,h=innerHeight,d=Math.min(2,devicePixelRatio||1);
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);
 ratio=Math.min(devicePixelRatio||1,touch?1.6:1.8,Math.sqrt((touch?1250000:2250000)/(w*h)));
 if(game){
  game.resize(w,h,ratio*quality);
  if(game.p&&state!=='home'&&state!=='loading'){game.render();hud(ctx,game,touch)}
 }
}
window.addEventListener('resize',resize);
let stickID=null;
function release(){
 input.stunt=null;input.flare=false;input.keys.clear();input.x=input.y=0;input.rocket=input.tap=false;stickID=null;
 $('stick').firstElementChild.style.transform='';
 document.querySelectorAll('#touch button').forEach(b=>b.classList.remove('on'));
}
function modal(type,title,content,actions){
 release();sound.level(false);$('overlay').hidden=false;$('touch').hidden=true;
 $('sub').textContent=type;$('caption').textContent=title;$('info').innerHTML=content;
 $('actions').replaceChildren();
 for(const [label,cb] of actions){
  const b=document.createElement('button');b.className=$('actions').children.length?'secondary':'primary';
  b.textContent=label;b.onclick=cb;$('actions').append(b);
 }
 $('actions').firstChild.focus({preventScroll:true});$('overlay').firstElementChild.scrollTop=0;
}
const escapeText=value=>{
 const el=document.createElement('span');el.textContent=String(value);return el.innerHTML;
};
const rows=list=>list.map(([a,b])=>'<div class="row"><span>'+escapeText(a)+'</span><b>'+escapeText(b)+'</b></div>').join('');
function guide(){
 const prevState=state;state='guide';
 const list=touch?[['Bank and turn','Stick left / right'],['Pitch','Stick up / down'],['Barrel roll / loop','Roll / Loop'],['Decoy flares','Flares'],['Change speed','Boost / Brake'],['Follow a fighter','Tap Track'],['Cannon','Hold Fire'],['Guided missile','Tap Missile'],['Cycle 4 views','Camera icon'],['Pause','Ⅱ']]:
 [['Bank and turn','A / D or ← / →'],['Pitch','W / S or ↑ / ↓'],['Barrel roll / loop','R / L'],['Decoy flares','X'],['Afterburner','Shift'],['Air brake','B'],['Follow a fighter','Hold E'],['Cannon','Hold Space'],['Guided missile','F'],['Cycle 4 views','C'],['Pause','Esc / P']];
 modal('Flight manual','Controls','<div class="helpgrid">'+rows(list)+'</div><p class="tip">Hold bank or pitch for a full rotation. Steer left as you start a left roll. Tap flares as often as needed. Fire on a green lock. Each dogfight starts with six missiles. Fly through a cyan ring to rearm. '+(touch?'Countersteer to level out. Moving the stick cancels tracking.':'Bank and pitch hold on release. Countersteer to level out.')+'</p>',[['Back',()=>prevState==='paused'?pause():home()]]);
}
$('guide').onclick=guide;
function home(){
 record();release();state='home';sound.level(false);
 document.body.classList.remove('flying');$('home').hidden=false;$('touch').hidden=$('camera').hidden=$('pause').hidden=$('overlay').hidden=true;
 $('status').textContent='';$('launch').disabled=false;
}
function pause(){
 cancelAnimationFrame(frameID);state='paused';
 if(room){
  modal('Online • Pilot '+(room.id+1),'In flight','Other pilots are still flying. '+(room.host?'Leaving closes the room for everyone.':''),[['Resume',resume],['Leave room',leave]]);
  return;
 }
 modal('Flight paused','Paused',rows(free?[['Mode','Free flight'],['Distance',(game.distance/1000).toFixed(1)+' km']]:[['Wave',game.wave+' / 3'],['Fighters down',game.kills+' / 12'],['Missiles',game.missiles+' / '+capacity],['Score',game.score]]),
 [['Resume',resume],['Controls',guide],['Main menu',home]]);
}
function results(){
 state='finished';record();
 if(room||racing){
  const data=[['Time',(game.time+game.penalty).toFixed(2)+' s'],['World',zones[map]]];
  if(racing)data.push(['Gates',game.gate+' / 9'],['Penalty',game.penalty+' s']);
  if(room){data.push(['Pilot',String(room.id+1)]);if(room.winner!==undefined)data.push(['Winner','Pilot '+(room.winner+1)])}
  modal(modeName(),game.finish,rows(data)+(room?.host?'<p class="tip">Keep this tab open while the other pilots finish.</p>':''),room?[[room.host?'Close room':'Leave room',leave]]:[['Fly again',launch],['Main menu',home]]);
  return;
 }
 modal('Debrief',game.finish,rows([['Flight time',Math.floor(game.time/60)+' m '+Math.floor(game.time%60)+' s'],['Distance',(game.distance/1000).toFixed(1)+' km'],...free?[]:[['Fighters down',game.kills+' / 12'],['Score',game.score],['Best score',best]]]),[['Fly again',launch],['Main menu',home],['Controls',guide]]);
}
function resume(){
 state='flight';release();document.activeElement?.blur();document.body.classList.add('flying');
 $('home').hidden=$('overlay').hidden=true;$('camera').hidden=$('pause').hidden=false;$('touch').hidden=!touch;$('weapons').hidden=free;
 prev=performance.now();sound.init();sound.level(true);frameID=requestAnimationFrame(loop);
}
function launch(){
 if(state!=='home'&&state!=='finished')return;
 sound.init();state='loading';$('launch').disabled=true;$('status').textContent='Preparing aircraft…';
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  try{
   if(room&&room.phase!=='preparing')return;
   if(game&&(game.map!==map||game.model!==jet||game.room||room)){
    game.renderer.dispose?.();
    const c=$('sky');c.replaceWith(c.cloneNode(false));game=null;quality=1;
   }
   if(!game)game=new Flight($('sky'),sound,touch,map,jet);
   game.start(free,racing,room);resize();
   if(room){game.render();$('status').textContent='Waiting for the other pilots…';room.send({kind:'ready'});return}
   game.tick(1/60,input);game.render();hud(ctx,game,touch);resume();
  }catch(err){console.error(err);leave();$('status').textContent='Graphics unavailable. Reload in a current browser.'}
 }));
}
$('launch').onclick=launch;$('launch').disabled=false;
$('pause').onclick=pause;
function changeView(){
 if(state==='flight'){
  game.cameraMode=(game.cameraMode+1)%4;
  if(game.cameraMode===3)game.tell('WIDE CHASE',1.45);
 }
}
$('camera').onclick=changeView;
function loop(now){
 if(state!=='flight')return;
 const elapsed=Math.max(0,(now-prev)/1000);prev=now;
 let dt=Math.min(.1,elapsed);
 if(elapsed>.043)slow++;else slow=Math.max(0,slow-1);
 if(slow>34&&quality>.62){quality=Math.max(.62,quality*.84);slow=0;game.resize(innerWidth,innerHeight,ratio*quality)}
 while(dt>0){const step=Math.min(dt,1/60);game.tick(step,input);dt-=step}
 sound.level(true,game.crash?0:game.speed);
 if(touch)$('touch').hidden=!!game.crash;
 game.render();hud(ctx,game,touch);
 if(room?.winner!==undefined&&racing&&game.gate===9&&!game.finish)game.end('Course complete');
 if(touch){
  const flares=$('flares');
  flares.classList.toggle('ready',game.threat>0);
 }
 if(touch&&!free){
  $('missile').lastElementChild.textContent=game.missiles?'MSL '+game.missiles+'/'+capacity:'Reload';
  $('missile').style.borderColor=!game.missiles?'#63f6ff':game.lock===1&&!game.cool?'#7affbe':'';
 }
 if(game.finish&&game.delay<=0){results();return}
 frameID=requestAnimationFrame(loop);
}
function action(k,on){
 if(on){
  input.keys.add(k);
  if(k==='KeyX')input.flare=true;
  if(k==='KeyR'||k==='KeyL'){
   input.stunt=k==='KeyR'?'roll':'loop';
   input.keys.delete('KeyE');$('track').classList.remove('on');
  }
  if(k==='KeyF')input.rocket=true;
  if(k==='Space')input.tap=true;
 }else input.keys.delete(k);
}
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 const k=e.code;
 if(k==='Escape'||k==='KeyP'){
  if(e.repeat)return;
  if(state==='flight')pause();else if(state==='paused')resume();else if(state==='guide')$('actions').firstChild.click();else if(['joining','options','lobby','picker','error'].includes(state))leave();
  return;
 }
 if(state==='home'&&!e.repeat&&k==='Enter'&&document.activeElement===document.body){launch();return}
 if(state!=='flight')return;
 if(k==='KeyC'&&!e.repeat)changeView();
 if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','KeyR','KeyL','KeyX','KeyF','KeyE','KeyB','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(k)){
  e.preventDefault();if(!e.repeat)action(k,true);
 }
});
window.addEventListener('keyup',e=>action(e.code,false));
window.addEventListener('blur',()=>{if(state==='flight')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='flight')pause()});
document.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&!touch){touch=true;if(state==='flight')$('touch').hidden=false}
});
for(const b of document.querySelectorAll('[data-key]')){
 const code=b.dataset.key;
 b.onpointerdown=e=>{
  e.preventDefault();b.setPointerCapture(e.pointerId);
  const active=code!=='KeyE'||!input.keys.has(code);b.classList.toggle('on',active);action(code,active);
 };
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{if(code!=='KeyE'){b.classList.remove('on');action(code,false)}};
}
const stick=$('stick');
function steer(e){
 if(stickID!==e.pointerId)return;
 const rect=stick.getBoundingClientRect(),r=rect.width*.35,dx=e.clientX-rect.left-rect.width*.5,dy=e.clientY-rect.top-rect.height*.5;
 const len=Math.max(r,Math.hypot(dx,dy));
 input.x=dx/len;input.y=-dy/len;
 stick.firstElementChild.style.transform='translate('+input.x*r+'px,'+(-input.y*r)+'px)';
}
stick.onpointerdown=e=>{
 e.preventDefault();stickID=e.pointerId;stick.setPointerCapture(stickID);
 action('KeyE',false);$('track').classList.remove('on');steer(e);
};
stick.onpointermove=steer;
stick.onpointercancel=stick.onlostpointercapture=stick.onpointerup=e=>{
 if(stickID===e.pointerId){stickID=null;input.x=input.y=0;stick.firstElementChild.style.transform=''}
};
