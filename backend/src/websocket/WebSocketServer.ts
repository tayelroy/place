import { WebSocketServer, WebSocket } from 'ws';
import { Server as HttpServer } from 'http';
import { PixelData } from '../canvas/CanvasStore.js';

export interface WSMessage {
  type: string;
  [key: string]: any;
}

export class PlaceWebSocketServer {
  private wss: WebSocketServer | null = null;
  private port?: number;
  private server?: HttpServer;
  private clients: Set<WebSocket> = new Set();
  private pingInterval?: NodeJS.Timeout;

  constructor(portOrServer?: number | HttpServer) {
    if (typeof portOrServer === 'number') {
      this.port = portOrServer;
    } else if (portOrServer instanceof HttpServer) {
      this.server = portOrServer;
    }
  }

  async start(): Promise<void> {
    if (this.server) {
      this.wss = new WebSocketServer({ server: this.server });
    } else if (this.port) {
      this.wss = new WebSocketServer({ port: this.port });
    } else {
      this.wss = new WebSocketServer({ noServer: true });
    }

    this.wss.on('connection', (ws: WebSocket) => {
      this.clients.add(ws);

      const welcomeMsg: WSMessage = {
        type: 'welcome',
        message: 'Connected to $place Canvas WebSocket server',
        connectedClients: this.clients.size,
      };
      ws.send(JSON.stringify(welcomeMsg));

      ws.on('close', () => {
        this.clients.delete(ws);
      });

      ws.on('error', () => {
        this.clients.delete(ws);
      });
    });

    // Heartbeat ping interval every 30 seconds
    this.pingInterval = setInterval(() => {
      for (const client of this.clients) {
        if (client.readyState === WebSocket.OPEN) {
          client.ping();
        }
      }
    }, 30000);
  }

  broadcastPixelDelta(pixel: PixelData): void {
    const payload: WSMessage = {
      type: 'pixel_delta',
      pixel,
    };
    const messageStr = JSON.stringify(payload);

    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(messageStr);
      }
    }
  }

  getConnectedClientsCount(): number {
    return this.clients.size;
  }

  async stop(): Promise<void> {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
    }
    for (const client of this.clients) {
      client.close();
    }
    this.clients.clear();

    if (this.wss) {
      await new Promise<void>((resolve) => {
        this.wss!.close(() => resolve());
      });
      this.wss = null;
    }
  }
}
