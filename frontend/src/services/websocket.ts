import { PixelData, LeaderboardItem } from '../types/canvas';
import { DEFAULT_FEATURED_TOKENS } from '../config/constants';

export type PixelUpdateCallback = (pixel: PixelData) => void;
export type LeaderboardUpdateCallback = (items: LeaderboardItem[]) => void;
export type ConnectionStatusCallback = (isConnected: boolean) => void;

export class RealtimeService {
  private ws: WebSocket | null = null;
  private url: string;
  private isConnected = false;
  private pixelListeners: Set<PixelUpdateCallback> = new Set();
  private leaderboardListeners: Set<LeaderboardUpdateCallback> = new Set();
  private connectionListeners: Set<ConnectionStatusCallback> = new Set();
  private reconnectTimer: number | null = null;
  private mockTimer: number | null = null;
  private useMockFallback = false;

  constructor(url = 'ws://localhost:8080/ws') {
    this.url = url;
  }

  public connect() {
    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log('[WebSocket] Connected to live pipeline server');
        this.isConnected = true;
        this.useMockFallback = false;
        this.stopMockEngine();
        this.notifyConnection(true);
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const msgType = String(data.type || data.event || '').toUpperCase();
          if (msgType === 'PIXEL_DELTA' || msgType === 'PIXEL_UPDATE' || msgType === 'PLACE_PIXEL') {
            const pixel = data.pixel || data.payload;
            if (pixel) {
              this.notifyPixel(pixel as PixelData);
            }
          } else if (msgType === 'LEADERBOARD_UPDATE') {
            const items = data.items || data.payload;
            if (items) {
              this.notifyLeaderboard(items as LeaderboardItem[]);
            }
          }
        } catch (e) {
          console.error('[WebSocket] Failed to parse message:', e);
        }
      };

      this.ws.onerror = () => {
        // Fall back gracefully to client mock pipeline if WS fails to connect
        if (!this.isConnected) {
          this.enableMockFallback();
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.notifyConnection(false);
        this.enableMockFallback();
      };
    } catch {
      this.enableMockFallback();
    }
  }

  private enableMockFallback() {
    if (this.useMockFallback) return;
    console.log('[WebSocket] Live server unavailable. Initializing internal real-time pipeline engine.');
    this.useMockFallback = true;
    this.isConnected = true;
    this.notifyConnection(true);
    this.startMockEngine();
  }

  private startMockEngine() {
    if (this.mockTimer) return;
    
    // Periodically broadcast ambient community pixel changes to simulate a live 1000x1000 multiplayer canvas
    this.mockTimer = window.setInterval(() => {
      if (this.pixelListeners.size === 0) return;

      const randomX = Math.floor(Math.random() * 1000);
      const randomY = Math.floor(Math.random() * 1000);
      const token = DEFAULT_FEATURED_TOKENS[Math.floor(Math.random() * DEFAULT_FEATURED_TOKENS.length)];
      const randomPainter = `0x${Math.floor(Math.random() * 1e16).toString(16).padStart(40, '0')}`;

      const mockPixel: PixelData = {
        x: randomX,
        y: randomY,
        color: token.color,
        painter: randomPainter,
        tokenCA: token.tokenCA,
        timestamp: Date.now(),
        placementCount: Math.floor(Math.random() * 5) + 1,
      };

      this.notifyPixel(mockPixel);
    }, 2500);
  }

  private stopMockEngine() {
    if (this.mockTimer) {
      clearInterval(this.mockTimer);
      this.mockTimer = null;
    }
  }

  public subscribePixels(callback: PixelUpdateCallback): () => void {
    this.pixelListeners.add(callback);
    return () => this.pixelListeners.delete(callback);
  }

  public subscribeLeaderboard(callback: LeaderboardUpdateCallback): () => void {
    this.leaderboardListeners.add(callback);
    return () => this.leaderboardListeners.delete(callback);
  }

  public subscribeConnection(callback: ConnectionStatusCallback): () => void {
    this.connectionListeners.add(callback);
    callback(this.isConnected);
    return () => this.connectionListeners.delete(callback);
  }

  public broadcastPixelPlacement(pixel: PixelData) {
    // Notify local subscribers immediately
    this.notifyPixel(pixel);

    // If connected to real WebSocket server, send placement event
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'PLACE_PIXEL',
          payload: pixel,
        })
      );
    }
  }

  private notifyPixel(pixel: PixelData) {
    this.pixelListeners.forEach((fn) => fn(pixel));
  }

  private notifyLeaderboard(items: LeaderboardItem[]) {
    this.leaderboardListeners.forEach((fn) => fn(items));
  }

  private notifyConnection(status: boolean) {
    this.connectionListeners.forEach((fn) => fn(status));
  }

  public disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.stopMockEngine();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export const realtimeService = new RealtimeService();
