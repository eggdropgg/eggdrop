const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const client = path.join(root, 'client');
const host = '127.0.0.1';
let port, origin;
const mime = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4'};
const site = http.createServer((req,res)=>{
  let file;
  try {
    const pathname = decodeURIComponent(new URL(req.url, origin).pathname);
    if (pathname === '/js/config.js') {
      res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});
      res.end('export const SERVER_URL = '+JSON.stringify('ws://'+host+':'+port));
      return;
    }
    file = path.resolve(client, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(client + path.sep) || !fs.statSync(file).isFile()) throw Error();
  } catch { res.writeHead(404).end(); return; }
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
});
let backend;
function stop(code) { if(backend)backend.kill();site.close();process.exit(code); }
for(const signal of ['SIGINT','SIGTERM','SIGHUP']) process.on(signal,()=>stop(0));
function portError(e){console.error('Could not start the preview:',e.message,'Close any previous preview and try again.');stop(1)}
async function listen(server, preferred) {
  const bind = n => new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(n,host,()=>{server.off('error',reject);resolve(server.address().port)});
  });
  try { return await bind(preferred); }
  catch (error) { if(error.code !== 'EADDRINUSE') throw error; return bind(0); }
}
async function start(){
  const probe=http.createServer();
  port=await listen(probe,2567);
  await new Promise(resolve=>probe.close(resolve));
  origin='http://'+host+':'+await listen(site,8000);
  backend=spawn(process.execPath,['--watch','index.js'],{cwd:path.join(root,'server'),stdio:'inherit',
    env:{...process.env,PORT:String(port),EGGDROP_BIND:host}});
  backend.on('error',portError);
  backend.on('exit',code=>stop(code||0));
  for(let i=0;i<60;i++){
    try{
      const r=await fetch('http://'+host+':'+port+'/health');
      if(r.ok && (await r.text())==='EggDrop is running.'){
        console.log('\nPlay EggDrop at '+origin+'\nRefresh after client edits. Server edits restart the server; create a new room. Press Ctrl+C to stop.');
        if(process.platform==='darwin')spawn('open',[origin],{stdio:'ignore'}).on('error',()=>{});
        return;
      }
    }catch{}
    await new Promise(r=>setTimeout(r,250));
  }
  console.error('The game server did not become ready. Check the messages above.');stop(1);
}
start().catch(portError);
