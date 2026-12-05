import { browse,createGame,joinGame } from './network.js';
import { Motion } from './interpolate.js';
import { draw,scene } from './renderer.js';
import { LocalControls } from './local-controls.js';
import { bindInput } from './input.js';
import { SERVER_URL } from './config.js';

const $=id=>document.getElementById(id);
const colors=['White','Black','Gold','Brown'];
const motion=new Motion();
let game=null,lobby=null,picture=null,rosterKey='',joining=false,attempt=0,roundKey='',lastTick=0;
let directoryRows=[],dialogMode='',editReturn=null;
let name=localStorage.getItem('eggdrop-name')||'weepforsheep#'+(1000+crypto.getRandomValues(new Uint32Array(1))[0]%9000);
let color=localStorage.getItem('eggdrop-color')||'White';
const activeRoom=()=>['playing','suddenDeath'].includes(game?.state.phase)?game:null;
const controls=new LocalControls(activeRoom);
const stopInput=bindInput(activeRoom,controls);
function notice(text){$('notice').textContent=text}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function button(label,cls,click){const b=el('button',cls,label);b.type='button';b.onclick=click;return b}
function profiles(){
  for(const b of document.querySelectorAll('[data-edit]')){
    b.textContent=name;
    const pencil=document.createElementNS('http://www.w3.org/2000/svg','svg');
    pencil.setAttribute('viewBox','0 0 24 24');pencil.setAttribute('aria-hidden','true');
    pencil.innerHTML='<path fill="currentColor" d="m3 17-.7 4.7L7 21l12-12-4-4L3 17Zm13-13 2-2a1.5 1.5 0 0 1 2 0l2 2a1.5 1.5 0 0 1 0 2l-2 2Z"/>';
    b.append(pencil);b.setAttribute('aria-label','Edit display name, '+name);
    b.onclick=()=>openDialog('name',b);
  }
}
function openDialog(mode,source){
  dialogMode=mode;editReturn=source;const edit=mode==='name';
  $('dialog-title').textContent=edit?'Edit display name':'Join with code';
  $('dialog-label').textContent=edit?'Display name':'Room code';
  $('dialog-value').maxLength=edit?24:6;$('dialog-value').value=edit?name:'';
  $('submit').textContent=edit?'Save':'Join';$('dialog').showModal();$('dialog-value').select();
}
$('cancel').onclick=()=>$('dialog').close();
$('dialog').onclose=()=>editReturn?.focus();
$('dialog-form').onsubmit=e=>{
  e.preventDefault();const value=$('dialog-value').value.trim();if(!value)return;
  if(dialogMode==='name'){
    name=value;localStorage.setItem('eggdrop-name',name);game?.send('name',name);profiles();
  }else{enter(value)}
  $('dialog').close();
};
function showShell(){
  $('loading').hidden=true;$('movie').pause();$('shell').hidden=false;
  $('directory-head').hidden=!!game;$('room-head').hidden=!game;
  $('directory').hidden=!!game;$('chat-card').hidden=!game;
  if(!game){$('match').hidden=true;$('waiting').hidden=true}
}
function renderList(){
  const list=$('list');list.replaceChildren();$('empty').hidden=directoryRows.length>0;
  for(const r of directoryRows){
    const row=el('div','listing'),slots=el('div','slots');
    const n=r.metadata.playerCount;slots.setAttribute('aria-label',n+' of 4 players');
    for(let i=0;i<4;i++)slots.append(el('span',i<n?'slot full':'slot'));
    const join=button('Join','gold',()=>enter(r.roomId));join.disabled=joining||n>=4||r.locked;
    row.append(el('span','',r.metadata.hostName),slots,join);list.append(row);
  }
}
async function connect(){
  const token=++attempt;
  $('loading').hidden=false;$('shell').hidden=true;$('retry').hidden=true;$('load-text').textContent='';
  $('movie').play().catch(()=>{});
  const timer=setTimeout(()=>{if(token===attempt)$('load-text').textContent='Waking the game server…'},1800);
  try{
    let conn;
    for(let i=0;i<5;i++){
      try{
        conn=await browse(rows=>{directoryRows=rows;renderList()},()=>{
          if(token!==attempt)return;lobby=null;
          if(!game)connect();
        });
        break;
      }catch(err){
        if(!SERVER_URL||i===4)throw err;
        $('load-text').textContent='Waking the game server…';
        await new Promise(resolve=>setTimeout(resolve,Math.min(1000*2**i,6500)));
      }
    }
    if(token!==attempt){await conn.leave();return}
    lobby=conn;showShell();const code=new URL(location.href).searchParams.get('room');
    if(code)await enter(code);
  }catch(error){
    $('load-text').textContent=SERVER_URL?'The server is taking longer to wake. Try again.':error.message;
    $('retry').hidden=false;
  }finally{clearTimeout(timer)}
}
$('retry').onclick=connect;
function setCode(code){
  const u=new URL(location.href);if(code)u.searchParams.set('room',code);else u.searchParams.delete('room');
  history.replaceState(null,'',u);
}
function appendLog(entry){
  const log=$('log'),nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<45;
  const row=el('div','entry');row.append(el('strong','',entry.name),el('span','',entry.text));log.append(row);
  while(log.childElementCount>100)log.firstElementChild.remove();if(nearBottom)log.scrollTop=log.scrollHeight;
}
async function enter(code){
  if(joining||game)return;
  if(code&&!/^[A-Z2-9]{4,6}$/i.test(code)){notice('Enter a 4–6 character room code.');return}
  joining=true;$('create').disabled=true;renderList();notice('');
  try{
    const r=code?await joinGame(code,{name,color}):await createGame({name,color});
    game=r;setCode(r.roomId);rosterKey='';roundKey='';motion.reset();$('log').replaceChildren();
    r.onMessage('history',entries=>{if(game===r)for(const e of entries)appendLog(e)});
    r.onMessage('log',e=>{if(game===r)appendLog(e)});
    r.onMessage('notice',s=>{if(game===r)notice(s)});
    r.onError((_,m)=>{if(game===r)notice(m||'Room connection interrupted.')});
    r.onLeave(code=>{if(game!==r)return;stopInput();game=null;picture=null;setCode('');showShell();
      notice(code===4003?'The host removed you from the room.':code===1000||code===4000?'':'You left the room.');
      if(!lobby)connect();
    });
    r.onStateChange(()=>{if(game===r)updateRoom()});showShell();updateRoom();
  }catch(err){setCode('');notice(err.message||'Unable to join that room.')}
  finally{joining=false;$('create').disabled=false;renderList()}
}
$('create').onclick=()=>enter('');$('join-code').onclick=()=>openDialog('code',$('join-code'));
for(const id of ['leave','quit','result-quit'])$(id).onclick=()=>{stopInput();game?.leave()};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);notice('Invite link copied. Room code '+game.roomId)}
  catch{notice('Room code '+game.roomId+' · '+location.href)}
};
$('private').onchange=()=>game?.send('private',$('private').checked);
$('chat').onsubmit=e=>{e.preventDefault();const text=$('chat-text').value.trim();if(text&&game){game.send('chat',text);$('chat-text').value=''}};
$('primary').onclick=()=>{
  const s=game.state;if(s.host===game.sessionId)game.send('start');
  else game.send('ready',!s.players.get(game.sessionId).ready);
};
$('replay').onclick=()=>game?.send('replay');
function closeMenu(){document.querySelector('.popover')?.remove()}
document.addEventListener('click',e=>{if(!e.target.closest('.player'))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
function renderSeats(s,host){
  const entries=[...s.players];const key=JSON.stringify([s.host,s.private,entries.map(([id,p])=>[id,p.seat,p.color,p.name,p.bot,p.ready])]);
  if(rosterKey===key)return;rosterKey=key;
  $('seats').replaceChildren();const self=game.sessionId;
  for(let seat=0;seat<4;seat++){
    const pair=entries.find(([,p])=>p.seat===seat),row=el('div','room-row'),left=el('div','player');
    const status=el('div','status');
    if(!pair){
      left.append(el('span','avatar'),el('span','player-name','Open spot'));
      if(host)status.append(button('＋ Add bot','link',()=>game.send('addBot')));
    }else{
      const [id,p]=pair;
      const avatar=id===self?button('','avatar '+p.color,()=>{
        const free=colors.filter(c=>c===p.color||!entries.some(([,other])=>other.color===c));
        if(free.length===1){notice('All four colors are in use.');return}
        const next=free[(free.indexOf(p.color)+1)%free.length];game.send('color',next);
      }):el('span','avatar '+p.color);
      avatar.title=p.color+' chicken'+(id===self?' · Change color':'');avatar.setAttribute('aria-label',avatar.title);
      left.append(avatar);
      if(host&&id!==self&&!p.bot){
        const trigger=button(p.name,'name-btn',()=>{
          const open=!!left.querySelector('.popover');closeMenu();if(open)return;
          const remove=button('Remove player','popover',()=>{game.send('kick',id);closeMenu()});left.append(remove);remove.focus()
        });trigger.setAttribute('aria-haspopup','true');left.append(trigger);
      }else left.append(el('span','player-name',p.name+(id===s.host&&!host?' (host)':'')));
      if(host&&id===self)status.textContent='You';
      else if(p.bot&&host)status.append(button('⊗ Remove bot','link',()=>game.send('removeBot',id)));
      else{status.textContent=p.ready||id===s.host?'✔':'—';status.classList.add('check');status.setAttribute('aria-label',p.ready||id===s.host?'Ready':'Waiting')}
    }
    row.append(left,status);$('seats').append(row);
  }
  $('privacy').hidden=!host;$('private').checked=s.private;
  const ready=s.players.get(self)?.ready;
  $('primary').textContent=host?(entries.length===1?'Start solo game':'Start game'):ready?'Ready ✓':'I’m ready';
  $('primary').disabled=host&&entries.length>1&&entries.some(([id,p])=>id!==self&&!p.bot&&!p.ready);
}
let sound,previousEggs=new Set(),previousBlast=false,previousAlive=true,previousPhase='';
function activateAudio(){try{sound??=new AudioContext();sound.resume().catch(()=>{})}catch{}}
addEventListener('pointerdown',activateAudio,{once:true});addEventListener('keydown',activateAudio,{once:true});
function tone(start,end,duration){
  if(sound?.state!=='running'||document.hidden)return;
  const t=sound.currentTime,o=sound.createOscillator(),g=sound.createGain();o.type='triangle';
  o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
  g.gain.setValueAtTime(.075,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);
  o.connect(g);g.connect(sound.destination);o.start(t);o.stop(t+duration);
}
function updateRoom(){
  const s=game?.state;if(!s?.players)return;
  const self=game.sessionId,p=s.players.get(self);if(!p)return;
  if(p.color!==color){color=p.color;localStorage.setItem('eggdrop-color',color)}
  const host=s.host===self,waiting=s.phase==='lobby';
  $('waiting').hidden=!waiting;$('match').hidden=waiting;
  if(waiting){renderSeats(s,host);picture=null;return}
  const key=game.roomId+':'+s.round;
  if(key!==roundKey){stopInput();controls.reset();roundKey=key;lastTick=0;previousEggs.clear();previousBlast=false;previousAlive=true;previousPhase='';rosterKey='';notice('')}
  motion.receive(s);picture=scene(s);lastTick=s.tick;
  const eggs=new Set([...s.eggs.values()].filter(e=>e.owner===self).map(e=>e.tile+':'+e.due));
  if([...eggs].some(id=>!previousEggs.has(id)))tone(520,245,.11);
  const blast=Math.max(0,...s.blasts.values());if(blast&&blast!==previousBlast)tone(210,45,.2);
  if(p.recoverAt)stopInput();
  if(previousAlive&&!p.alive){stopInput();tone(440,145,.34)}
  if(previousPhase==='countdown'&&s.phase==='playing')tone(880,880,.19);
  previousEggs=eggs;previousBlast=blast;previousAlive=p.alive;previousPhase=s.phase;
  $('round').textContent='Strawberry Garden • Round '+s.round;
  const seconds=Math.ceil(Math.max(0,s.endsAt-Math.max(s.startAt,s.tick))/20);
  $('clock').textContent=s.phase==='suddenDeath'?'Sudden death':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  $('stats').textContent=p.color+' chicken · '+[...s.players.values()].filter(v=>v.alive).length+' in play · '+(p.recoverAt?'Recovering':p.alive?
    'Speed '+Math.round(100*(1+.05*(p.feathers+p.range-1)))+'% / Eggs '+p.capacity+' / Range '+p.range:
    s.phase==='results'?'Knocked out':'Ghost · movement only');
  $('overlay').hidden=!['countdown','results'].includes(s.phase);$('result-actions').hidden=s.phase!=='results';
  $('replay').hidden=!host;$('drop').disabled=!p.alive||Boolean(p.recoverAt);
  $('cue').textContent=s.phase==='countdown'?Math.max(1,Math.ceil((s.startAt-s.tick)/20)):
    s.winner?(s.players.get(s.winner)?.name||'Chicken')+' wins!':s.solo?'You were knocked out!':'It’s a draw!';
}
function frame(now){
  if(activeRoom() && picture){
    controls.frame(now);
    const p=game.state.players.get(game.sessionId);
    motion.localPosition=p?controls.sample(p,game.state,now):null;
    motion.localFacing=controls.direction;
    motion.previewEggs=controls.previewEggs;
  }else {motion.localPosition=null;motion.previewEggs=[];}
  if(game&&picture&&!$('match').hidden)draw($('board'),picture,game.sessionId,motion,game.state.phase==='results'?lastTick:motion.time(now));
  requestAnimationFrame(frame);
}
function animateLogo(){
  const v=$('movie'),canvas=$('egg-loop'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  function paint(){
    if(!$('loading').hidden&&v.readyState>=2){
      ctx.drawImage(v,0,0,180,180);const pixels=ctx.getImageData(0,0,180,180);
      for(let i=0;i<pixels.data.length;i+=4){
        const brightest=Math.max(pixels.data[i],pixels.data[i+1],pixels.data[i+2]);
        pixels.data[i+3]=Math.min(255,brightest*2);
      }
      ctx.putImageData(pixels,0,0);canvas.hidden=false;$('poster').hidden=true;
    }
    if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(paint);
    else if(!v.paused)requestAnimationFrame(paint);
  }
  if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(paint);else v.addEventListener('play',paint);
}
profiles();animateLogo();requestAnimationFrame(frame);connect();
