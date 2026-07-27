import React, { useState, useEffect } from 'react';
import { WalletState, EraStats } from '../types/canvas';
import { shortenAddress } from '../utils/eip712';
import { 
  Trophy, 
  Layers, 
  Wallet, 
  Clock, 
  Users, 
  ShieldCheck, 
  Zap, 
  Activity,
  CircleDot
} from 'lucide-react';

interface HeaderProps {
  wallet: WalletState;
  eraStats: EraStats;
  wsConnected: boolean;
  onOpenWallet: () => void;
  onToggleLeaderboard: () => void;
  onToggleOverlay: () => void;
  showLeaderboard: boolean;
  showOverlay: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  wallet,
  eraStats,
  wsConnected,
  onOpenWallet,
  onToggleLeaderboard,
  onToggleOverlay,
  showLeaderboard,
  showOverlay,
}) => {
  const [timeLeft, setTimeLeft] = useState<string>('');

  useEffect(() => {
    const updateCountdown = () => {
      const diff = Math.max(0, eraStats.endsAt - Math.floor(Date.now() / 1000));
      const hours = Math.floor(diff / 3600);
      const minutes = Math.floor((diff % 3600) / 60);
      const seconds = diff % 60;
      setTimeLeft(`${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m ${seconds.toString().padStart(2, '0')}s`);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [eraStats.endsAt]);

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-slate-950/80 backdrop-blur-md border-b border-slate-800/80 px-4 py-2.5 text-white flex flex-wrap items-center justify-between shadow-2xl gap-2">
      {/* Brand & Network Identity */}
      <div className="flex items-center space-x-3">
        <div className="relative group flex items-center gap-2.5 cursor-pointer">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 via-cyan-500 to-violet-600 p-[2px] shadow-lg shadow-emerald-500/20 group-hover:shadow-emerald-500/40 transition-all duration-300">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center font-black text-emerald-400 text-lg font-mono">
              $p
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-xl tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-cyan-300 to-white">
                $place
              </h1>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <CircleDot className="w-2.5 h-2.5 animate-pulse text-emerald-400" />
                Robinhood L2
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
              1000x1000 EIP-712 Canvas Matrix
            </p>
          </div>
        </div>
      </div>

      {/* Era & Live Stats Bar */}
      <div className="hidden lg:flex items-center gap-4 bg-slate-900/90 border border-slate-800/90 px-3.5 py-1.5 rounded-xl text-xs shadow-inner">
        {/* Era Countdown */}
        <div className="flex items-center gap-2 border-r border-slate-800 pr-4">
          <Clock className="w-4 h-4 text-cyan-400 animate-spin-slow" />
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-medium tracking-wider">Era #{eraStats.eraNumber} Ends</div>
            <div className="font-mono font-bold text-cyan-300">{timeLeft || '23h 59m'}</div>
          </div>
        </div>

        {/* Total Pixels Placed */}
        <div className="flex items-center gap-2 border-r border-slate-800 pr-4">
          <Activity className="w-4 h-4 text-emerald-400" />
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-medium tracking-wider">Total Paints</div>
            <div className="font-mono font-semibold text-slate-200">
              {eraStats.totalPixelsPlaced.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Active Painters */}
        <div className="flex items-center gap-2 border-r border-slate-800 pr-4">
          <Users className="w-4 h-4 text-violet-400" />
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-medium tracking-wider">Painters</div>
            <div className="font-mono font-semibold text-slate-200">{eraStats.activePainters} online</div>
          </div>
        </div>

        {/* WS Connection Status */}
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${wsConnected ? 'bg-emerald-500 shadow-sm shadow-emerald-500/80 animate-pulse' : 'bg-amber-500'}`} />
          <span className="text-[11px] text-slate-300 font-medium">
            {wsConnected ? 'WebSocket Live' : 'Connecting...'}
          </span>
        </div>
      </div>

      {/* Action Buttons & Wallet Connection */}
      <div className="flex items-center gap-2">
        {/* Leaderboard Drawer Toggle */}
        <button
          onClick={onToggleLeaderboard}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 border ${
            showLeaderboard
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-lg shadow-emerald-500/10'
              : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
          }`}
          title="Toggle Era Leaderboard"
        >
          <Trophy className="w-4 h-4 text-amber-400" />
          <span className="hidden md:inline">Leaderboard</span>
        </button>

        {/* Template Overlay Modal Toggle */}
        <button
          onClick={onToggleOverlay}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 border ${
            showOverlay
              ? 'bg-violet-500/20 text-violet-300 border-violet-500/50 shadow-lg shadow-violet-500/10'
              : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
          }`}
          title="Toggle Community Template Overlay"
        >
          <Layers className="w-4 h-4 text-violet-400" />
          <span className="hidden md:inline">Template</span>
        </button>

        {/* Staked Balance Indicator */}
        {wallet.isConnected && (
          <div className="hidden sm:flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-xl text-xs">
            <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400/20" />
            <span className="text-slate-400">Staked:</span>
            <span className="font-mono font-bold text-amber-300">{wallet.stakedBalance} $PLACE</span>
          </div>
        )}

        {/* Connect Wallet Button */}
        <button
          onClick={onOpenWallet}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-300 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 active:scale-95"
        >
          {wallet.isConnected ? (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>{shortenAddress(wallet.address || '')}</span>
              {wallet.isGuest && (
                <span className="bg-slate-950/40 text-[10px] text-emerald-950 px-1.5 py-0.5 rounded font-mono font-bold">
                  DEMO
                </span>
              )}
            </>
          ) : (
            <>
              <Wallet className="w-4 h-4" />
              <span>Connect Wallet</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
