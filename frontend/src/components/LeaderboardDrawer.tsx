import React, { useState } from 'react';
import { LeaderboardItem } from '../types/canvas';
import { shortenAddress } from '../utils/eip712';
import { 
  Trophy, 
  X, 
  Search, 
  ExternalLink, 
  TrendingUp, 
  Flame, 
  Sparkles 
} from 'lucide-react';

interface LeaderboardDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: LeaderboardItem[];
}

export const LeaderboardDrawer: React.FC<LeaderboardDrawerProps> = ({
  isOpen,
  onClose,
  items,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  const filteredItems = items.filter(
    (item) =>
      item.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tokenCA.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const topWinner = items[0];

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-96 bg-slate-950/95 backdrop-blur-2xl border-l border-slate-800 shadow-2xl flex flex-col text-slate-200 animate-in slide-in-from-right duration-300">
      {/* Drawer Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-base text-white tracking-tight flex items-center gap-1.5">
              Era Leaderboard
            </h2>
            <p className="text-[11px] text-slate-400">Real-time WebSocket Matrix Tally</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Top Winner Spotlight Banner */}
      {topWinner && (
        <div className="p-4 bg-gradient-to-br from-amber-500/15 via-violet-500/10 to-slate-950 border-b border-slate-800 relative overflow-hidden">
          <div className="absolute top-2 right-2 opacity-10 pointer-events-none">
            <Flame className="w-24 h-24 text-amber-400" />
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1 mb-1">
            <Sparkles className="w-3 h-3" /> Current Era #1 Leader
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xl font-extrabold font-mono text-white flex items-center gap-2">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: topWinner.color }} />
                {topWinner.symbol}
              </div>
              <div className="text-xs text-slate-400">{topWinner.name}</div>
            </div>
            <div className="text-right font-mono">
              <div className="text-lg font-bold text-emerald-400">
                {topWinner.pixelCount.toLocaleString()} px
              </div>
              <div className="text-[11px] text-slate-400 font-semibold">
                {topWinner.percentage.toFixed(2)}% Canvas
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search Input */}
      <div className="p-3 border-b border-slate-800">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search token symbol or 0x address..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Leaderboard Items List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
        {filteredItems.map((item, index) => {
          const rank = index + 1;
          const isTop3 = rank <= 3;
          return (
            <div
              key={item.tokenCA}
              className={`p-3 rounded-2xl border transition-all duration-200 flex items-center justify-between gap-3 ${
                rank === 1
                  ? 'bg-slate-900/90 border-amber-500/40 shadow-lg shadow-amber-500/5'
                  : rank === 2
                  ? 'bg-slate-900/70 border-slate-700/60'
                  : rank === 3
                  ? 'bg-slate-900/60 border-amber-800/40'
                  : 'bg-slate-900/40 border-slate-800/60 hover:bg-slate-900/70'
              }`}
            >
              {/* Rank & Token Meta */}
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 ${
                    rank === 1
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30'
                      : rank === 2
                      ? 'bg-slate-300 text-slate-950'
                      : rank === 3
                      ? 'bg-amber-700 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  #{rank}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-mono font-extrabold text-sm text-white truncate">
                      {item.symbol}
                    </span>
                    <a
                      href={item.dexUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-slate-500 hover:text-amber-400 transition-colors p-0.5"
                      title="Trade on DEX Screener"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono truncate">
                    {shortenAddress(item.tokenCA, 4)}
                  </div>
                </div>
              </div>

              {/* Pixel Tally & Share */}
              <div className="text-right shrink-0">
                <div className="font-mono font-extrabold text-xs text-slate-200">
                  {item.pixelCount.toLocaleString()} px
                </div>
                <div className="flex items-center justify-end gap-1 text-[10px] font-semibold text-emerald-400">
                  <TrendingUp className="w-3 h-3" />
                  <span>{item.percentage.toFixed(2)}%</span>
                </div>
              </div>
            </div>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="text-center py-8 text-slate-500 text-xs">
            No matching ERC-20 token contracts found.
          </div>
        )}
      </div>
    </div>
  );
};
