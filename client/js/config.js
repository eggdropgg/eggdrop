// Set this to the WebSocket URL of your Render service before publishing to GitHub Pages.
export const SERVER_URL = ['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  ? 'ws://localhost:2567' : 'wss://eggdrop-server.onrender.com';
