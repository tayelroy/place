import React from 'react';
import { WalletState } from '../types/canvas';
import { shortenAddress } from '../utils/eip712';
import { 
  Wallet, 
  X, 
  ShieldCheck, 
  Sparkles, 
  LogOut, 
  Zap, 
  ArrowUpRight 
} from 'lucide-react';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallet: WalletState;
  onConnectGuest: () => void;
  onDisconnect: () => void;
}

export const WalletModal: React.FC<WalletModalProps> = ({
  isOpen,
  onClose,
  wallet,
  onConnectGuest,
  onDisconnect,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-slate-200 relative space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-lg text-white">Connect Web3 Wallet</h3>
              <p className="text-xs text-slate-400">Robinhood Chain L2 (EIP-712 Zero-Gas Engine)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Connected State View */}
        {wallet.isConnected ? (
          <div className="space-y-4">
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium">Connected Address</span>
                <span className="text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> VERIFIED
                </span>
              </div>
              <div className="font-mono text-sm font-extrabold text-emerald-400 flex items-center justify-between">
                <span>{shortenAddress(wallet.address || '', 8)}</span>
                <a
                  href={`https://explorer.robinhood.com/address/${wallet.address}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-400 hover:text-white p-1"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              </div>

              {/* Staking & Cooldown Info */}
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-amber-400 font-semibold">
                  <Zap className="w-4 h-4" />
                  <span>{wallet.stakedBalance} $PLACE Staked</span>
                </div>
                <div className="text-slate-400">
                  Cooldown: <span className="font-mono font-bold text-white">{wallet.cooldownSeconds}s</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                onDisconnect();
                onClose();
              }}
              className="w-full py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-800/80 text-red-300 font-bold text-xs flex items-center justify-center gap-2 transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span>Disconnect Wallet</span>
            </button>
          </div>
        ) : (
          /* Disconnected Options View */
          <div className="space-y-3">
            {/* Demo / Guest Wallet Instant Connect */}
            <button
              onClick={() => {
                onConnectGuest();
                onClose();
              }}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-cyan-500/10 to-violet-500/15 border border-emerald-500/40 hover:border-emerald-400 text-left transition-all duration-200 group shadow-lg"
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                  <span className="font-extrabold text-sm text-white">Instant Demo / Guest Wallet</span>
                </div>
                <span className="text-[10px] uppercase font-bold bg-emerald-500 text-slate-950 px-2 py-0.5 rounded">
                  Fastest
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Pre-configured with 5,000 $PLACE staked balance & 30s zero-gas EIP-712 signing.
              </p>
            </button>

            {/* Injected Wallet (MetaMask / Rabby / WalletConnect) */}
            <button
              onClick={() => {
                onConnectGuest();
                onClose();
              }}
              className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-left transition-all duration-200 flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center font-bold text-orange-400 text-xs">
                  🦊
                </div>
                <div>
                  <div className="font-bold text-sm text-white">Browser Web3 Wallet</div>
                  <div className="text-xs text-slate-400">MetaMask, Rabby, Coinbase Wallet</div>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
