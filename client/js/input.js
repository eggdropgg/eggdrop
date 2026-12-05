export function bindInput(current, controls) {
  const keys={ArrowUp:'UP',KeyW:'UP',ArrowDown:'DOWN',KeyS:'DOWN',ArrowLeft:'LEFT',KeyA:'LEFT',ArrowRight:'RIGHT',KeyD:'RIGHT',Space:'DROP_EGG'};
  let held=null;

  function stop(){
    if(held)controls.change(null);
    held=null;

  }
  function press(id,action){
    if(!current())return;
    if(action==='DROP_EGG'){controls.egg();return}
    held={id,action};
    controls.change(action);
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
