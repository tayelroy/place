import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { createApp } from './app.js';

describe('Backend Server API Endpoints', () => {
  let app: ReturnType<typeof createApp>['app'];
  let services: ReturnType<typeof createApp>['services'];
  let testAccount = privateKeyToAccount(generatePrivateKey());

  beforeEach(() => {
    testAccount = privateKeyToAccount(generatePrivateKey());
    const created = createApp({
      chainId: 42161,
      contractAddress: '0x1234567890123456789012345678901234567890',
      baseCooldownSeconds: 300,
    });
    app = created.app;
    services = created.services;
  });

  it('GET /health should return 200 OK', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/canvas/snapshot should return canvas dimensions and active pixels', async () => {
    const res = await request(app).get('/api/canvas/snapshot');
    expect(res.status).toBe(200);
    expect(res.body.width).toBe(1000);
    expect(res.body.height).toBe(1000);
    expect(Array.isArray(res.body.pixels)).toBe(true);
  });

  it('GET /api/pixel should return inspect details for given coordinate', async () => {
    const res = await request(app).get('/api/pixel?x=10&y=20');
    expect(res.status).toBe(200);
    expect(res.body.x).toBe(10);
    expect(res.body.y).toBe(20);
    expect(res.body.color).toBe('#FFFFFF');
  });

  it('POST /api/pixel/place should reject invalid coordinates', async () => {
    const res = await request(app)
      .post('/api/pixel/place')
      .send({
        payload: {
          x: 2000,
          y: 50,
          color: 0xff0000,
          ca: '0x1111111111111111111111111111111111111111',
          painter: testAccount.address,
          nonce: '0',
          deadline: '9999999999',
        },
        signature: '0x1234',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Out of bounds');
  });

  it('POST /api/pixel/place should successfully process signed placement', async () => {
    const payload = {
      x: 100,
      y: 100,
      color: 0xff0000,
      ca: '0x1111111111111111111111111111111111111111',
      painter: testAccount.address,
      nonce: 0n,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
    };

    const signature = await testAccount.signTypedData({
      domain: services.authEngine.domain,
      types: services.authEngine.types,
      primaryType: 'PixelPlacement',
      message: payload,
    });

    const res = await request(app)
      .post('/api/pixel/place')
      .send({
        payload: {
          ...payload,
          nonce: payload.nonce.toString(),
          deadline: payload.deadline.toString(),
        },
        signature,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.pixel.x).toBe(100);
    expect(res.body.queueId).toBeDefined();

    // Verify leaderboard updated
    const lbRes = await request(app).get('/api/leaderboard');
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard).toHaveLength(1);
    expect(lbRes.body.leaderboard[0].ca).toBe('0x1111111111111111111111111111111111111111');
  });

  it('POST /api/pixel/place should enforce cooldown on consecutive placements', async () => {
    const payload1 = {
      x: 100,
      y: 100,
      color: 0xff0000,
      ca: '0x1111111111111111111111111111111111111111',
      painter: testAccount.address,
      nonce: 0n,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
    };

    const sig1 = await testAccount.signTypedData({
      domain: services.authEngine.domain,
      types: services.authEngine.types,
      primaryType: 'PixelPlacement',
      message: payload1,
    });

    // First placement succeeds
    const res1 = await request(app)
      .post('/api/pixel/place')
      .send({
        payload: {
          ...payload1,
          nonce: payload1.nonce.toString(),
          deadline: payload1.deadline.toString(),
        },
        signature: sig1,
      });
    expect(res1.status).toBe(200);

    // Second placement immediately after fails with 429
    const payload2 = { ...payload1, x: 101, nonce: 1n };
    const sig2 = await testAccount.signTypedData({
      domain: services.authEngine.domain,
      types: services.authEngine.types,
      primaryType: 'PixelPlacement',
      message: payload2,
    });

    const res2 = await request(app)
      .post('/api/pixel/place')
      .send({
        payload: {
          ...payload2,
          nonce: payload2.nonce.toString(),
          deadline: payload2.deadline.toString(),
        },
        signature: sig2,
      });

    expect(res2.status).toBe(429);
    expect(res2.body.error).toContain('Cooldown active');
  });
});
