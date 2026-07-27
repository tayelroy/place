import { describe, it, expect, beforeEach } from 'vitest';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { CooldownAndSigEngine, PlacementPayload } from './CooldownAndSigEngine.js';

describe('CooldownAndSigEngine', () => {
  const chainId = 42161;
  const contractAddress = '0x1234567890123456789012345678901234567890';
  let engine: CooldownAndSigEngine;
  let testAccount = privateKeyToAccount(generatePrivateKey());

  beforeEach(() => {
    testAccount = privateKeyToAccount(generatePrivateKey());
    engine = new CooldownAndSigEngine({
      chainId,
      verifyingContract: contractAddress,
      baseCooldownSeconds: 300,
    });
  });

  it('should verify valid EIP-712 signature for pixel placement', async () => {
    const payload: PlacementPayload = {
      x: 100,
      y: 200,
      color: 0xff0000,
      ca: '0x1111111111111111111111111111111111111111',
      painter: testAccount.address,
      nonce: 1n,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
    };

    const signature = await testAccount.signTypedData({
      domain: engine.domain,
      types: engine.types,
      primaryType: 'PixelPlacement',
      message: payload,
    });

    const isValid = await engine.verifySignature(payload, signature);
    expect(isValid).toBe(true);
  });

  it('should reject signature if painter mismatch or tampered payload', async () => {
    const otherAccount = privateKeyToAccount(generatePrivateKey());
    const payload: PlacementPayload = {
      x: 100,
      y: 200,
      color: 0xff0000,
      ca: '0x1111111111111111111111111111111111111111',
      painter: testAccount.address,
      nonce: 1n,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
    };

    // Signed by other account
    const signature = await otherAccount.signTypedData({
      domain: engine.domain,
      types: engine.types,
      primaryType: 'PixelPlacement',
      message: payload,
    });

    const isValid = await engine.verifySignature(payload, signature);
    expect(isValid).toBe(false);
  });

  it('should reject expired deadline', async () => {
    const payload: PlacementPayload = {
      x: 100,
      y: 200,
      color: 0xff0000,
      ca: '0x1111111111111111111111111111111111111111',
      painter: testAccount.address,
      nonce: 1n,
      deadline: BigInt(Math.floor(Date.now() / 1000) - 10), // expired
    };

    const signature = await testAccount.signTypedData({
      domain: engine.domain,
      types: engine.types,
      primaryType: 'PixelPlacement',
      message: payload,
    });

    const isValid = await engine.verifySignature(payload, signature);
    expect(isValid).toBe(false);
  });

  it('should enforce cooldown timer for painter', async () => {
    const painter = testAccount.address;

    // First placement allowed
    const check1 = engine.checkCooldown(painter);
    expect(check1.allowed).toBe(true);

    // Record placement
    engine.recordPlacement(painter);

    // Second placement immediately after should be blocked by cooldown
    const check2 = engine.checkCooldown(painter);
    expect(check2.allowed).toBe(false);
    expect(check2.remainingSeconds).toBeGreaterThan(0);
  });

  it('should apply lower cooldown for stakers', async () => {
    const painter = testAccount.address;

    // Mock 1000 $PLACE staked balance -> 30s cooldown
    engine.setStakedBalance(painter, 1000n * 10n ** 18n);

    expect(engine.getCooldownForUser(painter)).toBe(30);

    engine.recordPlacement(painter);
    const check = engine.checkCooldown(painter);
    expect(check.remainingSeconds).toBeLessThanOrEqual(30);
  });
});
