import { hashTypedData, verifyTypedData, Hex } from 'viem';
import { DEFAULT_EIP712_DOMAIN, EIP712_PIXEL_TYPES } from '../config/constants';
import { PixelPlacementPayload, EIP712Domain } from '../types/canvas';

/**
 * Convert color hex string (#RRGGBB) to uint24 numeric hex format (e.g. 0xFF5733)
 */
export function colorHexToUint24(hexStr: string): number {
  const cleanHex = hexStr.replace('#', '');
  return parseInt(cleanHex, 16);
}

/**
 * Convert uint24 numeric hex format back to color hex string (#RRGGBB)
 */
export function uint24ToColorHex(val: number): string {
  return '#' + val.toString(16).padStart(6, '0').toUpperCase();
}

/**
 * Validates whether an address string is a valid Ethereum 0x contract address format
 */
export function isValidEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Formats an EOA or CA address for display (0x1234...5678)
 */
export function shortenAddress(address: string, chars = 4): string {
  if (!address || address.length < 8) return address || '';
  return `${address.substring(0, chars + 2)}...${address.substring(address.length - chars)}`;
}

/**
 * Hash EIP-712 Pixel placement typed data
 */
export function hashPixelPlacementTypedData(
  payload: PixelPlacementPayload,
  domain: EIP712Domain = DEFAULT_EIP712_DOMAIN
): Hex {
  return hashTypedData({
    domain: {
      name: domain.name,
      version: domain.version,
      chainId: BigInt(domain.chainId),
      verifyingContract: domain.verifyingContract,
    },
    types: EIP712_PIXEL_TYPES,
    primaryType: 'PixelPlacement',
    message: {
      x: payload.x,
      y: payload.y,
      color: payload.color,
      tokenCA: payload.tokenCA as `0x${string}`,
      nonce: payload.nonce,
      timestamp: payload.timestamp,
    },
  });
}

/**
 * Verify EIP-712 Pixel placement signature off-chain
 */
export async function verifyPixelPlacementSignature(
  payload: PixelPlacementPayload,
  signature: Hex,
  expectedAddress: `0x${string}`,
  domain: EIP712Domain = DEFAULT_EIP712_DOMAIN
): Promise<boolean> {
  try {
    return await verifyTypedData({
      address: expectedAddress,
      domain: {
        name: domain.name,
        version: domain.version,
        chainId: BigInt(domain.chainId),
        verifyingContract: domain.verifyingContract,
      },
      types: EIP712_PIXEL_TYPES,
      primaryType: 'PixelPlacement',
      message: {
        x: payload.x,
        y: payload.y,
        color: payload.color,
        tokenCA: payload.tokenCA as `0x${string}`,
        nonce: payload.nonce,
        timestamp: payload.timestamp,
      },
      signature,
    });
  } catch (err) {
    console.error('Failed to verify EIP-712 signature:', err);
    return false;
  }
}
