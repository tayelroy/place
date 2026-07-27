import http from 'http';
import { createApp } from './server/app.js';
import { PlaceWebSocketServer } from './websocket/WebSocketServer.js';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
const CHAIN_ID = process.env.CHAIN_ID ? parseInt(process.env.CHAIN_ID, 10) : 42161;
const CONTRACT_ADDRESS = process.env.PLACE_CANVAS_CONTRACT || '0x0000000000000000000000000000000000000000';

const { app, services } = createApp({
  chainId: CHAIN_ID,
  contractAddress: CONTRACT_ADDRESS,
  baseCooldownSeconds: 300,
});

const server = http.createServer(app);
const wsServer = new PlaceWebSocketServer(server);

async function startServer() {
  await wsServer.start();
  server.listen(PORT, () => {
    console.log(`🚀 $place Canvas Backend Server running on http://localhost:${PORT}`);
    console.log(`📡 WebSocket Pipeline attached on ws://localhost:${PORT}`);
    console.log(`⛓️ Chain ID: ${CHAIN_ID}, Contract: ${CONTRACT_ADDRESS}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
