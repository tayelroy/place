import React, { useState, useEffect } from 'react';
import { WalletState, PixelData } from '../types/canvas';
import { DEFAULT_FEATURED_TOKENS } from '../config/constants';
import { isValidEthereumAddress, colorHexToUint24, hashPixelPlacementTypedData } from '../utils/eip712';
import { 
  Paintbrush, 
  ChevronDown, 
  Send, 
  CheckCircle2, 
  Loader2, 
  ShieldAlert, 
  Sparkles,
  Zap
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface PlacementBarProps {
  selectedPixel: { x: number; y: number } | null;
  selectedColor: string;
  wallet: WalletState;
  onOpenWallet: () => void;
  onPixelPlaced: (pixel: PixelData) => void;
}

export const PlacementBar: React.FC<PlacementBarProps> = ({
  selectedPixel,
  selectedColor,
  wallet,
  onOpenWallet,
  onPixelPlaced,
}) => {
  const [targetCA, setTargetCA] = useState<string>(DEFAULT_FEATURED_TOKENS[0].tokenCA);
  const [showPresetDropdown, setShowPresetDropdown] = useState<boolean>(false);
  const [signingStep, setSigningStep] = useState<'idle' | 'signing' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);

  // Cooldown countdown timer effect
  useEffect(() => {
    if (!wallet.lastPlacedTimestamp) return;
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - wallet.lastPlacedTimestamp!) / 1000);
      const remaining = Math.max(0, wallet.cooldownSeconds - elapsed);
      setCooldownRemaining(remaining);
      if (remaining === 0) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [wallet.lastPlacedTimestamp, wallet.cooldownSeconds]);

  const handlePlacePixel = async () => {
    if (!wallet.isConnected) {
      onOpenWallet();
      return;
    }

    if (!selectedPixel) {
      setErrorMessage('Please click a coordinate on the canvas first!');
      return;
    }

    if (!isValidEthereumAddress(targetCA)) {
      setErrorMessage('Invalid Target ERC-20 Token Contract Address (0x format required)');
      return;
    }

    if (cooldownRemaining > 0) {
      setErrorMessage(`Cooldown active! Please wait ${cooldownRemaining}s before painting next pixel.`);
      return;
    }

    setErrorMessage('');
    setSigningStep('signing');

    try {
      const nonce = BigInt(Date.now());
      const timestamp = BigInt(Math.floor(Date.now() / 1000));
      const colorUint24 = colorHexToUint24(selectedColor);

      const payload = {
        x: selectedPixel.x,
        y: selectedPixel.y,
        color: colorUint24,
        tokenCA: targetCA,
        nonce,
        timestamp,
      };

      // Generate EIP-712 typed data hash
      const typedHash = hashPixelPlacementTypedData(payload);
      console.log('[EIP-712] Typed data message hashed:', typedHash);

      // Simulate wallet signing delay
      await new Promise((res) => setTimeout(res, 800));
      setSigningStep('submitting');

      // Simulate off-chain relayer queue submission
      await new Promise((res) => setTimeout(res, 900));

      const newPixel: PixelData = {
        x: selectedPixel.x,
        y: selectedPixel.y,
        color: selectedColor,
        painter: wallet.address || '0x0000000000000000000000000000000000007120',
        tokenCA: targetCA,
        timestamp: Date.now(),
        placementCount: 1,
      };

      onPixelPlaced(newPixel);
      setSigningStep('success');

      // Trigger Confetti Burst on placement success!
      confetti({
        particleCount: 40,
        spread: 60,
        origin: { y: 0.85 },
        colors: [selectedColor, '#00F5A0', '#00D3DD'],
      });

      setTimeout(() => {
        setSigningStep('idle');
      }, 2500);
    } catch (err: any) {
      console.error('Failed to sign pixel placement:', err);
      setSigningStep('error');
      setErrorMessage(err.message || 'Signature rejected or relayer submission failed');
    }
  };

  const selectedTokenMeta = DEFAULT_FEATURED_TOKENS.find(
    (t) => t.tokenCA.toLowerCase() === targetCA.toLowerCase()
  );

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[95%] max-w-2xl bg-slate-950/90 backdrop-blur-2xl border border-slate-800/90 p-3 rounded-2xl shadow-2xl text-white flex flex-col md:flex-row items-center gap-3">
      {/* Selected Pixel & Color Summary Badge */}
      <div className="flex items-center gap-3 bg-slate-900/90 px-3.5 py-2 rounded-xl border border-slate-800 w-full md:w-auto shrink-0 justify-between md:justify-start">
        <div className="flex items-center gap-2">
          <div
            className="w-5 h-5 rounded-lg border border-white/20 shadow-sm"
            style={{ backgroundColor: selectedColor }}
          />
          <div className="font-mono text-xs font-bold text-slate-200">
            {selectedPixel ? `(${selectedPixel.x}, ${selectedPixel.y})` : 'Select Pixel'}
          </div>
        </div>
        <span className="text-[10px] font-mono uppercase text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
          {selectedColor}
        </span>
      </div>

      {/* Target ERC-20 CA Input Field & Preset Selector */}
      <div className="relative flex-1 w-full">
        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl overflow-hidden focus-within:border-emerald-500/60 transition-colors">
          <div className="px-2.5 text-xs text-slate-400 font-semibold uppercase tracking-wide flex items-center gap-1 border-r border-slate-800 shrink-0">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Target Token:</span>
          </div>
          <input
            type="text"
            value={targetCA}
            onChange={(e) => setTargetCA(e.target.value)}
            placeholder="0x... ERC-20 Token Contract Address"
            className="w-full bg-transparent px-3 py-2 text-xs font-mono text-white placeholder-slate-500 focus:outline-none"
          />
          <button
            onClick={() => setShowPresetDropdown(!showPresetDropdown)}
            className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1 border-l border-slate-800 transition-colors shrink-0"
          >
            <span>{selectedTokenMeta ? selectedTokenMeta.symbol : 'Presets'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Token Presets Dropdown */}
        {showPresetDropdown && (
          <div className="absolute bottom-full left-0 right-0 mb-2 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden z-50 p-1 space-y-1">
            <div className="text-[10px] uppercase font-bold text-slate-400 px-2.5 py-1">Featured Robinhood Tokens</div>
            {DEFAULT_FEATURED_TOKENS.map((token) => (
              <button
                key={token.tokenCA}
                onClick={() => {
                  setTargetCA(token.tokenCA);
                  setShowPresetDropdown(false);
                }}
                className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-slate-800 flex items-center justify-between text-xs transition-colors"
              >
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: token.color }} />
                  <span className="font-bold text-white font-mono">{token.symbol}</span>
                  <span className="text-slate-400 text-[11px] font-sans">{token.name}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-500">
                  {token.tokenCA.substring(0, 6)}...{token.tokenCA.slice(-4)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Primary Action Button (Zero-Gas EIP-712 Signing) */}
      <button
        onClick={handlePlacePixel}
        disabled={signingStep !== 'idle' || cooldownRemaining > 0}
        className={`w-full md:w-auto px-5 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all duration-300 shadow-xl shrink-0 ${
          cooldownRemaining > 0
            ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
            : signingStep !== 'idle'
            ? 'bg-slate-800 text-emerald-400 border border-emerald-500/40'
            : 'bg-gradient-to-r from-emerald-400 via-cyan-400 to-violet-500 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 shadow-emerald-500/20 hover:shadow-emerald-500/40 active:scale-95'
        }`}
      >
        {cooldownRemaining > 0 ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            <span>Cooldown: {cooldownRemaining}s</span>
          </>
        ) : signingStep === 'signing' ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
            <span>Signing EIP-712...</span>
          </>
        ) : signingStep === 'submitting' ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            <span>Relayer Queuing...</span>
          </>
        ) : signingStep === 'success' ? (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Painted!</span>
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4" />
            <span>Paint Pixel (Zero-Gas EIP-712)</span>
          </>
        )}
      </button>

      {/* Error Message Toast */}
      {errorMessage && (
        <div className="absolute -top-12 left-0 right-0 bg-red-950/90 border border-red-800 text-red-300 text-xs px-3.5 py-2 rounded-xl flex items-center gap-2 shadow-xl animate-in fade-in slide-in-from-bottom-2">
          <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
          <span className="truncate">{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
