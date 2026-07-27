import { EIP712Domain, LeaderboardItem } from '../types/canvas';

export const CANVAS_SIZE = 1000;
export const CANVAS_TOTAL_PIXELS = CANVAS_SIZE * CANVAS_SIZE;

export const ROBINHOOD_CHAIN_ID = 10041;
export const PLACE_CANVAS_CONTRACT = '0x7120000000000000000000000000000000007120' as const;

export const DEFAULT_EIP712_DOMAIN: EIP712Domain = {
  name: 'PlaceCanvas',
  version: '1',
  chainId: ROBINHOOD_CHAIN_ID,
  verifyingContract: PLACE_CANVAS_CONTRACT,
};

export const EIP712_PIXEL_TYPES = {
  PixelPlacement: [
    { name: 'x', type: 'uint16' },
    { name: 'y', type: 'uint16' },
    { name: 'color', type: 'uint24' },
    { name: 'tokenCA', type: 'address' },
    { name: 'nonce', type: 'uint256' },
    { name: 'timestamp', type: 'uint256' },
  ],
};

// 16 Classic r/place Palette Colors + Neon Accents
export const COLOR_PALETTE = [
  '#FFFFFF', // White
  '#E4E4E4', // Light Gray
  '#888888', // Medium Gray
  '#222222', // Dark Gray
  '#FFA7D1', // Pink
  '#E50000', // Red
  '#E59500', // Orange
  '#A06A42', // Brown
  '#E5D900', // Yellow
  '#94E044', // Lime Green
  '#02BE01', // Green
  '#00D3DD', // Cyan
  '#0083C7', // Blue
  '#0000EA', // Dark Blue
  '#CF6EE4', // Magenta
  '#820080', // Purple
  '#7928CA', // Electric Violet
  '#00F5A0', // Neon Emerald
];

export const DEFAULT_FEATURED_TOKENS: Omit<LeaderboardItem, 'pixelCount' | 'percentage'>[] = [
  {
    tokenCA: '0x0000000000000000000000000000000000007120',
    symbol: '$PLACE',
    name: 'Place Governance',
    color: '#00F5A0',
    dexUrl: 'https://dexscreener.com/robinhood/0x0000000000000000000000000000000000007120',
    explorerUrl: 'https://explorer.robinhood.com/address/0x0000000000000000000000000000000000007120',
  },
  {
    tokenCA: '0x1111111111111111111111111111111111111111',
    symbol: '$HOOD',
    name: 'Robinhood Token',
    color: '#00D3DD',
    dexUrl: 'https://dexscreener.com/robinhood/0x1111111111111111111111111111111111111111',
    explorerUrl: 'https://explorer.robinhood.com/address/0x1111111111111111111111111111111111111111',
  },
  {
    tokenCA: '0x2222222222222222222222222222222222222222',
    symbol: '$PEPE',
    name: 'Pepe Robinhood',
    color: '#02BE01',
    dexUrl: 'https://dexscreener.com/robinhood/0x2222222222222222222222222222222222222222',
    explorerUrl: 'https://explorer.robinhood.com/address/0x2222222222222222222222222222222222222222',
  },
  {
    tokenCA: '0x3333333333333333333333333333333333333333',
    symbol: '$ROBIN',
    name: 'Robin DAO',
    color: '#E59500',
    dexUrl: 'https://dexscreener.com/robinhood/0x3333333333333333333333333333333333333333',
    explorerUrl: 'https://explorer.robinhood.com/address/0x3333333333333333333333333333333333333333',
  },
  {
    tokenCA: '0x4444444444444444444444444444444444444444',
    symbol: '$CHAD',
    name: 'GigaChad RH',
    color: '#7928CA',
    dexUrl: 'https://dexscreener.com/robinhood/0x4444444444444444444444444444444444444444',
    explorerUrl: 'https://explorer.robinhood.com/address/0x4444444444444444444444444444444444444444',
  },
];

export const PRESET_TEMPLATES = [
  {
    id: 'rh-feather',
    name: 'Robinhood Feather',
    imageUrl: 'https://raw.githubusercontent.com/feathericons/feather/master/icons/feather.svg',
    x: 450,
    y: 450,
    width: 100,
    height: 100,
    opacity: 0.65,
    visible: false,
  },
  {
    id: 'place-logo',
    name: '$place Insignia',
    imageUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" fill="%230b0d17"/><rect x="10" y="10" width="40" height="40" fill="%2300F5A0"/><rect x="70" y="10" width="40" height="40" fill="%2300D3DD"/><rect x="10" y="70" width="40" height="40" fill="%237928CA"/><rect x="70" y="70" width="40" height="40" fill="%23E59500"/><circle cx="60" cy="60" r="20" fill="%23FFFFFF"/></svg>',
    x: 200,
    y: 200,
    width: 120,
    height: 120,
    opacity: 0.7,
    visible: false,
  },
];
