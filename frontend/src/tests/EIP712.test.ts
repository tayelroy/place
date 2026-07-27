import { describe, it, expect } from 'vitest';
import { 
  colorHexToUint24, 
  uint24ToColorHex, 
  isValidEthereumAddress, 
  shortenAddress, 
  hashPixelPlacementTypedData 
} from '../utils/eip712';

describe('EIP-712 Utilities', () => {
  it('converts color hex strings to uint24 numbers accurately', () => {
    expect(colorHexToUint24('#FF0000')).toBe(0xff0000);
    expect(colorHexToUint24('#00F5A0')).toBe(0x00f5a0);
    expect(colorHexToUint24('#000000')).toBe(0x000000);
  });

  it('converts uint24 numbers back to #RRGGBB color hex strings', () => {
    expect(uint24ToColorHex(0xff0000)).toBe('#FF0000');
    expect(uint24ToColorHex(0x00f5a0)).toBe('#00F5A0');
    expect(uint24ToColorHex(0x000000)).toBe('#000000');
  });

  it('validates 0x Ethereum contract address format', () => {
    expect(isValidEthereumAddress('0x1111111111111111111111111111111111111111')).toBe(true);
    expect(isValidEthereumAddress('0x0000000000000000000000000000000000007120')).toBe(true);
    expect(isValidEthereumAddress('0xinvalid')).toBe(false);
    expect(isValidEthereumAddress('1111111111111111111111111111111111111111')).toBe(false);
  });

  it('shortens 0x addresses for UI display', () => {
    const address = '0x1234567890abcdef1234567890abcdef12345678';
    expect(shortenAddress(address, 4)).toBe('0x1234...5678');
  });

  it('hashes EIP-712 pixel placement payload into deterministic 32-byte hex string', () => {
    const payload = {
      x: 500,
      y: 500,
      color: 0x00f5a0,
      tokenCA: '0x1111111111111111111111111111111111111111',
      nonce: 100n,
      timestamp: 1700000000n,
    };

    const hash = hashPixelPlacementTypedData(payload);
    expect(hash).toMatch(/^0x[a-fA-F0-9]{64}$/);
  });
});
