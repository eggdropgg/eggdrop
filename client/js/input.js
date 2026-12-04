export function bindInput(current) {
  const keys={ArrowUp:'UP',KeyW:'UP',ArrowDown:'DOWN',KeyS:'DOWN',ArrowLeft:'LEFT',KeyA:'LEFT',ArrowRight:'RIGHT',KeyD:'RIGHT',Space:'DROP_EGG'};
  let held=null;
  const send=(action,pressed)=>current()?.send('input',{action,pressed});
  function stop(){if(held)send(held.action,false);held=null}
  function press(id,action){
    if(!current())return;
    if(action==='DROP_EGG'){send(action,true);return}
    stop();held={id,action};send(action,true);
  }
  addEventListener('keydown',e=>{
    if(!keys[e.code]||!current()||(e.target.closest('input,textarea,dialog,[contenteditable=true]')||(e.code==='Space'&&e.target.closest('button'))))return;
    e.preventDefault();if(!e.repeat)press(e.code,keys[e.code]);
  });
  addEventListener('keyup',e=>{if(held?.id===e.code)stop()});
  addEventListener('blur',stop);document.addEventListener('focusin',e=>{if(e.target.matches('input,textarea'))stop()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  for(const b of document.querySelectorAll('[data-dir]')){
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(e.pointerId,b.dataset.dir)};
    b.onlostpointercapture=e=>{if(held?.id===e.pointerId)stop()};
  }
  document.getElementById('drop').onclick=()=>press('drop','DROP_EGG');
  return stop;
}
