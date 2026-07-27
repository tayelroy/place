import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import WebSocket from 'ws';
import { PlaceWebSocketServer } from './WebSocketServer.js';
import { PixelData } from '../canvas/CanvasStore.js';

describe('PlaceWebSocketServer', () => {
  let wss: PlaceWebSocketServer;
  const testPort = 8089;

  beforeEach(async () => {
    wss = new PlaceWebSocketServer(testPort);
    await wss.start();
  });

  afterEach(async () => {
    await wss.stop();
  });

  it('should accept client connection and send welcome frame', async () => {
    const ws = new WebSocket(`ws://localhost:${testPort}`);

    const message = await new Promise<string>((resolve) => {
      ws.on('message', (data) => {
        resolve(data.toString());
      });
    });

    const parsed = JSON.parse(message);
    expect(parsed.type).toBe('welcome');
    expect(parsed.connectedClients).toBeGreaterThanOrEqual(1);

    ws.close();
  });

  it('should broadcast pixel delta update to all connected clients', async () => {
    const client1 = new WebSocket(`ws://localhost:${testPort}`);
    const client2 = new WebSocket(`ws://localhost:${testPort}`);

    await Promise.all([
      new Promise((res) => client1.on('open', res)),
      new Promise((res) => client2.on('open', res)),
    ]);

    const pixelData: PixelData = {
      x: 42,
      y: 42,
      color: '#FF00FF',
      ca: '0x1234567890123456789012345678901234567890',
      painter: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      timestamp: Date.now(),
    };

    const client1MessagePromise = new Promise<any>((resolve) => {
      client1.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'pixel_delta') {
          resolve(msg);
        }
      });
    });

    const client2MessagePromise = new Promise<any>((resolve) => {
      client2.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'pixel_delta') {
          resolve(msg);
        }
      });
    });

    wss.broadcastPixelDelta(pixelData);

    const [msg1, msg2] = await Promise.all([client1MessagePromise, client2MessagePromise]);

    expect(msg1.type).toBe('pixel_delta');
    expect(msg1.pixel.x).toBe(42);
    expect(msg1.pixel.color).toBe('#FF00FF');
    expect(msg2.pixel.ca).toBe('0x1234567890123456789012345678901234567890');

    client1.close();
    client2.close();
  });
});
