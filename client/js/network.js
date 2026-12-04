import { SERVER_URL } from './config.js';
const server = SERVER_URL ? new Colyseus.Client(SERVER_URL) : null;
export async function browse(onRows, onLost) {
  if (!server) throw Error('Set SERVER_URL in client/js/config.js to your Render WebSocket URL.');
  const lobby=await server.joinOrCreate('lobby'), rows=new Map();
  const paint=()=>onRows([...rows.values()].filter(r=>r.name==='eggdrop'&&!r.private&&r.metadata?.hostName));
  lobby.onMessage('rooms',list=>{rows.clear();for(const r of list)rows.set(r.roomId,r);paint()});
  lobby.onMessage('+',([id,row])=>{rows.set(id,row);paint()});
  lobby.onMessage('-',id=>{rows.delete(id);paint()});
  lobby.onLeave(onLost);return lobby;
}
export const createGame = profile=>server.create('eggdrop',profile);
export const joinGame = (code,profile)=>server.joinById(code.trim().toUpperCase(),profile);
