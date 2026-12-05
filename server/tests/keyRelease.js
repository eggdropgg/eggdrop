// Release occurs between two display frames, before a server acknowledgement.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
async function test(){
  let now=0;
  Object.defineProperty(globalThis,'performance',{value:{now:()=>now}});
  globalThis.EggWalk=require('../game/walk');
  const js=readFileSync(path.join(__dirname,'../../client/js/local-controls.js'),'utf8')
    .replace("import './walk.js';",'');
  const {LocalControls}=await import('data:text/javascript,'+encodeURIComponent(js));
  const p={worldX:2,worldY:2,alive:true,ack:0,feathers:0,range:1};
  const state={board:'.'.repeat(117),eggs:new Map(),round:1};
  const controls=new LocalControls(()=>({state,send(){}}));
  controls.change('RIGHT');
  now=32;const lastFrame=controls.sample(p,state,now);
  now=43;controls.change(null);
  now=62;assert.deepEqual(controls.sample(p,state,now),lastFrame);
  controls.change('DOWN');
  now=78;const corner=controls.sample(p,state,now);
  assert.equal(corner[0],2);assert(corner[1]>2);
  console.log('Between-frame release and immediate centered turn passed');
}
test().catch(e=>{console.error(e);process.exitCode=1});
