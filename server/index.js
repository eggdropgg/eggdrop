const http = require('node:http');
const { Server, LobbyRoom } = require('@colyseus/core');
const { WebSocketTransport } = require('@colyseus/ws-transport');
const { EggDropRoom } = require('./rooms/EggDropRoom');

const httpServer = http.createServer((req,res) => {
  const healthy = req.url === '/health' || req.url === '/';
  res.writeHead(healthy ? 200 : 404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(healthy ? 'EggDrop is running.' : 'Unknown route.');
});
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer, maxPayload: 8192 })
});
gameServer.define('lobby', LobbyRoom);
gameServer.define('eggdrop', EggDropRoom).enableRealtimeListing();
gameServer.listen(Number(process.env.PORT || 2567), process.env.EGGDROP_BIND || '0.0.0.0').catch(err => {
  console.error(err);
  process.exitCode = 1;
});
