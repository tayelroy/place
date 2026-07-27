import React, { useState } from 'react';
import { PixelData } from '../types/canvas';
import { shortenAddress } from '../utils/eip712';
import { DEFAULT_FEATURED_TOKENS } from '../config/constants';
import { 
  X, 
  Copy, 
  Check, 
  ExternalLink, 
  User, 
  Coins, 
  Paintbrush, 
  Calendar,
  Hash
} from 'lucide-react';

interface PixelInspectorProps {
  pixel: PixelData | null;
  selectedCoord: { x: number; y: number } | null;
  onClose: () => void;
  onSelectForPlacement: (x: number, y: number) => void;
}

export const PixelInspector: React.FC<PixelInspectorProps> = ({
  pixel,
  selectedCoord,
  onClose,
  onSelectForPlacement,
}) => {
  const [copiedEOA, setCopiedEOA] = useState(false);
  const [copiedCA, setCopiedCA] = useState(false);

  if (!selectedCoord) return null;

  const coordKey = `(${selectedCoord.x}, ${selectedCoord.y})`;
  const colorHex = pixel?.color || '#0f172a';
  const painterEOA = pixel?.painter || '0x0000000000000000000000000000000000000000';
  const tokenCA = pixel?.tokenCA || '0x0000000000000000000000000000000000007120';
  
  const tokenMeta = DEFAULT_FEATURED_TOKENS.find(
    (t) => t.tokenCA.toLowerCase() === tokenCA.toLowerCase()
  ) || {
    symbol: '$CUSTOM',
    name: 'Custom ERC-20',
    dexUrl: `https://dexscreener.com/robinhood/${tokenCA}`,
    explorerUrl: `https://explorer.robinhood.com/address/${tokenCA}`,
  };

  const copyToClipboard = (text: string, isCA: boolean) => {
    navigator.clipboard.writeText(text);
    if (isCA) {
      setCopiedCA(true);
      setTimeout(() => setCopiedCA(false), 2000);
    } else {
      setCopiedEOA(true);
      setTimeout(() => setCopiedEOA(false), 2000);
    }
  };

  return (
    <div className="fixed top-16 right-4 z-40 w-80 bg-slate-950/90 backdrop-blur-xl border border-slate-800 rounded-2xl p-4 shadow-2xl text-slate-200 animate-in fade-in slide-in-from-right-4 duration-200">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
        <div className="flex items-center gap-2">
          <div
            className="w-5 h-5 rounded-md border border-white/20 shadow-inner"
            style={{ backgroundColor: colorHex }}
          />
          <h3 className="font-extrabold text-sm text-white font-mono flex items-center gap-1">
            Pixel {coordKey}
          </h3>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Details List */}
      <div className="space-y-3 text-xs">
        {/* Color Hex */}
        <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800/80 flex items-center justify-between">
          <span className="text-slate-400 font-medium">Color Hex:</span>
          <span className="font-mono font-bold text-white px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
            {colorHex.toUpperCase()}
          </span>
        </div>

        {/* Painter EOA */}
        <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <User className="w-3.5 h-3.5 text-cyan-400" /> Painter EOA:
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => copyToClipboard(painterEOA, false)}
                className="hover:text-white transition-colors p-0.5"
                title="Copy Address"
              >
                {copiedEOA ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <a
                href={`https://explorer.robinhood.com/address/${painterEOA}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-cyan-400 transition-colors p-0.5"
                title="View on Explorer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
          <div className="font-mono text-emerald-400 font-semibold truncate">
            {shortenAddress(painterEOA, 6)}
          </div>
        </div>

        {/* Tagged ERC-20 Contract Address */}
        <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <Coins className="w-3.5 h-3.5 text-amber-400" /> Tagged ERC-20 CA:
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => copyToClipboard(tokenCA, true)}
                className="hover:text-white transition-colors p-0.5"
                title="Copy Address"
              >
                {copiedCA ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <a
                href={tokenMeta.dexUrl}
                target="_blank"
                rel="noreferrer"
                className="hover:text-amber-400 transition-colors p-0.5"
                title="View DEX Pair"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-amber-300 font-bold">{tokenMeta.symbol}</span>
            <span className="font-mono text-slate-400 text-[11px]">
              {shortenAddress(tokenCA, 4)}
            </span>
          </div>
        </div>

        {/* Paint Count & Timestamp */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800/80 flex items-center gap-2">
            <Hash className="w-3.5 h-3.5 text-violet-400" />
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Paints</div>
              <div className="font-mono font-bold text-slate-200">
                {pixel?.placementCount || 1}
              </div>
            </div>
          </div>
          <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800/80 flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Updated</div>
              <div className="font-mono text-[10px] text-slate-300">
                {pixel?.timestamp ? new Date(pixel.timestamp).toLocaleTimeString() : 'Initial'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Paint Action Button */}
      <button
        onClick={() => onSelectForPlacement(selectedCoord.x, selectedCoord.y)}
        className="w-full mt-4 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
      >
        <Paintbrush className="w-4 h-4" />
        <span>Target Pixel ({selectedCoord.x}, {selectedCoord.y})</span>
      </button>
    </div>
  );
};
