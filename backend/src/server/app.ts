import express, { Request, Response } from 'express';
import cors from 'cors';
import { Hex, isAddress } from 'viem';
import { CanvasStore, PixelData } from '../canvas/CanvasStore.js';
import { LeaderboardEngine } from '../leaderboard/LeaderboardEngine.js';
import { CooldownAndSigEngine, PlacementPayload } from '../auth/CooldownAndSigEngine.js';
import { PlaceWebSocketServer } from '../websocket/WebSocketServer.js';
import { GaslessRelayerNode } from '../relayer/GaslessRelayerNode.js';

export interface AppConfig {
  chainId?: number;
  contractAddress?: string;
  baseCooldownSeconds?: number;
  canvasWidth?: number;
  canvasHeight?: number;
}

export interface AppInstance {
  app: express.Express;
  services: {
    canvasStore: CanvasStore;
    leaderboardEngine: LeaderboardEngine;
    authEngine: CooldownAndSigEngine;
    wsServer: PlaceWebSocketServer;
    relayerNode: GaslessRelayerNode;
  };
}

export function createApp(config: AppConfig = {}): AppInstance {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const canvasWidth = config.canvasWidth ?? 1000;
  const canvasHeight = config.canvasHeight ?? 1000;

  const canvasStore = new CanvasStore(canvasWidth, canvasHeight);
  const leaderboardEngine = new LeaderboardEngine(canvasWidth * canvasHeight);
  const authEngine = new CooldownAndSigEngine({
    chainId: config.chainId ?? 42161,
    verifyingContract: config.contractAddress ?? '0x0000000000000000000000000000000000000000',
    baseCooldownSeconds: config.baseCooldownSeconds ?? 300,
  });
  const wsServer = new PlaceWebSocketServer();
  const relayerNode = new GaslessRelayerNode();

  relayerNode.startAutoFlush();

  // Health check endpoint
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      uptime: process.uptime(),
      wsClients: wsServer.getConnectedClientsCount(),
      relayerStats: relayerNode.getStats(),
    });
  });

  // Get canvas snapshot
  app.get('/api/canvas/snapshot', (req: Request, res: Response) => {
    if (req.query.format === 'binary') {
      const buf = canvasStore.getSnapshotBuffer();
      res.setHeader('Content-Type', 'application/octet-stream');
      return res.send(buf);
    }
    const pixels = canvasStore.getAllActivePixels();
    res.json({
      width: canvasStore.width,
      height: canvasStore.height,
      totalPixels: canvasStore.getTotalPixels(),
      activePixelCount: pixels.length,
      pixels,
    });
  });

  // Inspect single pixel
  app.get('/api/pixel', (req: Request, res: Response) => {
    const x = parseInt(req.query.x as string, 10);
    const y = parseInt(req.query.y as string, 10);

    if (isNaN(x) || isNaN(y) || x < 0 || x >= canvasStore.width || y < 0 || y >= canvasStore.height) {
      return res.status(400).json({ error: 'Invalid coordinate parameters x, y' });
    }

    const pixel = canvasStore.getPixel(x, y);
    res.json(pixel);
  });

  // Get leaderboard
  app.get('/api/leaderboard', (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const leaderboard = leaderboardEngine.getLeaderboard(limit);
    res.json({ leaderboard });
  });

  // Get user cooldown status
  app.get('/api/cooldown/:address', (req: Request, res: Response) => {
    const address = req.params.address;
    if (!isAddress(address)) {
      return res.status(400).json({ error: 'Invalid EVM address' });
    }
    const cooldownInfo = authEngine.checkCooldown(address);
    const nextNonce = authEngine.getUserNextNonce(address);
    res.json({
      address: address.toLowerCase(),
      ...cooldownInfo,
      nextNonce: nextNonce.toString(),
    });
  });

  // Get relayer status
  app.get('/api/relayer/status', (_req: Request, res: Response) => {
    res.json({
      stats: relayerNode.getStats(),
    });
  });

  // Place pixel endpoint (Signature + Cooldown + Matrix + Leaderboard + Relayer + WS)
  app.post('/api/pixel/place', async (req: Request, res: Response) => {
    try {
      const { payload: rawPayload, signature } = req.body;

      if (!rawPayload || !signature) {
        return res.status(400).json({ error: 'Missing payload or signature in body' });
      }

      const x = Number(rawPayload.x);
      const y = Number(rawPayload.y);
      const colorNum = Number(rawPayload.color);
      const ca = String(rawPayload.ca || '');
      const painter = String(rawPayload.painter || '');
      const nonce = BigInt(rawPayload.nonce ?? '0');
      const deadline = BigInt(rawPayload.deadline ?? '0');

      if (x < 0 || x >= canvasStore.width || y < 0 || y >= canvasStore.height) {
        return res.status(400).json({ error: `Out of bounds coordinate: (${x}, ${y})` });
      }

      if (!isAddress(ca)) {
        return res.status(400).json({ error: 'Invalid ERC-20 contract address (ca)' });
      }

      if (!isAddress(painter)) {
        return res.status(400).json({ error: 'Invalid painter address' });
      }

      const payload: PlacementPayload = {
        x,
        y,
        color: colorNum,
        ca,
        painter,
        nonce,
        deadline,
      };

      // 1. Check Cooldown
      const cooldownCheck = authEngine.checkCooldown(painter);
      if (!cooldownCheck.allowed) {
        return res.status(429).json({
          error: `Cooldown active. Please wait ${cooldownCheck.remainingSeconds} seconds.`,
          cooldown: cooldownCheck,
        });
      }

      // 2. Verify EIP-712 Signature
      const isSigValid = await authEngine.verifySignature(payload, signature as Hex);
      if (!isSigValid) {
        return res.status(400).json({ error: 'Invalid or expired EIP-712 signature' });
      }

      // Format color hex string
      const hexColor = `#${(colorNum & 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`;

      const newPixelData: PixelData = {
        x,
        y,
        color: hexColor,
        ca: ca.toLowerCase(),
        painter: painter.toLowerCase(),
        timestamp: Date.now(),
      };

      // 3. Record placement cooldown
      authEngine.recordPlacement(painter);

      // 4. Update Canvas Matrix
      const prevPixelData = canvasStore.setPixel(newPixelData);

      // 5. Update Leaderboard Tally
      leaderboardEngine.handlePixelUpdate(prevPixelData, newPixelData);

      // 6. Enqueue into Gasless Relayer Node
      const queuedItem = relayerNode.enqueuePlacement(payload, signature as Hex);

      // 7. Broadcast live delta update via WebSockets
      wsServer.broadcastPixelDelta(newPixelData);

      const nextCooldown = authEngine.checkCooldown(painter);

      res.json({
        success: true,
        pixel: newPixelData,
        cooldown: nextCooldown,
        queueId: queuedItem.id,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Internal server error' });
    }
  });

  return {
    app,
    services: {
      canvasStore,
      leaderboardEngine,
      authEngine,
      wsServer,
      relayerNode,
    },
  };
}
