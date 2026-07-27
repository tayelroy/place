export interface PixelData {
  x: number;
  y: number;
  color: string; // Hex format #RRGGBB
  painter: string; // 0x Address of painter
  tokenCA: string; // 0x Address of tagged ERC-20 token
  timestamp: number; // Unix timestamp
  placementCount?: number;
}

export interface PixelPlacementPayload {
  x: number;
  y: number;
  color: number; // uint24 hex number e.g. 0xFF5733
  tokenCA: string;
  nonce: bigint;
  timestamp: bigint;
}

export interface EIP712Domain {
  name: string;
  version: string;
  chainId: number;
  verifyingContract: `0x${string}`;
}

export interface LeaderboardItem {
  tokenCA: string;
  symbol: string;
  name: string;
  color: string;
  pixelCount: number;
  percentage: number;
  dexUrl: string;
  explorerUrl: string;
}

export interface TemplateOverlay {
  id: string;
  name: string;
  imageUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  visible: boolean;
}

export interface WalletState {
  isConnected: boolean;
  address: `0x${string}` | null;
  stakedBalance: string;
  cooldownSeconds: number; // Cooldown duration based on stake
  lastPlacedTimestamp: number | null;
  isGuest: boolean;
}

export interface EraStats {
  eraNumber: number;
  endsAt: number; // Unix timestamp
  totalPixelsPlaced: number;
  activePainters: number;
  winningTokenCA: string;
  winningTokenSymbol: string;
}
