import { useState } from 'react';
import { Activity, Check, ChevronDown, Loader2, LogOut, RefreshCw, Star, Wallet } from 'lucide-react';
import { shortenAddress, timeAgo } from '../lib/format.js';

const SOURCE_LABELS = {
  live: 'Live',
  cache: 'Cached · 2m',
  'stale-cache': 'Stale cache',
  snapshot: 'Offline snapshot',
};

export default function Navbar({
  walletAddress,
  walletName,
  hasWalletProvider,
  walletBusy,
  onConnect,
  onDisconnect,
  onRefresh,
  refreshing,
  lastUpdatedAt,
  source,
  watchlistCount,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const connected = Boolean(walletAddress);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <a href="#top" className="flex min-w-0 items-center gap-3">
          <span className="bg-solana-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-[0_0_24px_rgba(153,69,255,0.45)]">
            <Activity className="h-5 w-5 text-white" strokeWidth={2.5} />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-extrabold tracking-tight text-white sm:text-base">
              Solana Narrative <span className="text-solana-gradient">&amp; Sector Pulse</span>
            </span>
            <span className="hidden text-[11px] font-medium tracking-wide text-slate-400 sm:block">
              COINGECKO × SUPERTEAM · LONG TAIL HACKATHON
            </span>
          </span>
        </a>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {/* Live status */}
          <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 md:flex">
            <span className="animate-pulse-dot h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-semibold text-slate-200">
              {SOURCE_LABELS[source] ?? 'Live'}
            </span>
            <span className="text-xs text-slate-500">· Updated {timeAgo(lastUpdatedAt)}</span>
          </div>

          {/* Watchlist count */}
          <div
            className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 sm:flex"
            title="Starred Solana sectors — saved locally"
          >
            <Star className={`h-3.5 w-3.5 ${watchlistCount > 0 ? 'fill-amber-300 text-amber-300' : 'text-slate-400'}`} />
            <span className="text-xs font-semibold text-slate-200">{watchlistCount}</span>
          </div>

          {/* Refresh */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/25 hover:bg-white/[0.08] disabled:opacity-50"
            title="Refresh live CoinGecko data (bypasses the 2-minute cache)"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>

          {/* Wallet */}
          {!connected ? (
            <button
              type="button"
              onClick={onConnect}
              disabled={walletBusy}
              className="bg-solana-gradient flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(124,108,255,0.45)] transition hover:brightness-110 disabled:opacity-60 sm:text-sm"
            >
              {walletBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
              <span className="hidden sm:inline">{hasWalletProvider ? 'Connect Phantom / Solana Wallet' : 'Connect Wallet'}</span>
              <span className="sm:hidden">Connect</span>
            </button>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-400/20 sm:text-sm"
                title={`${walletName ?? 'Solana Wallet'} · ${walletAddress}`}
              >
                <Check className="h-4 w-4 text-emerald-300" />
                <span className="font-mono">{shortenAddress(walletAddress)}</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-64 rounded-xl border border-white/10 bg-slate-900 p-3 shadow-2xl">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{walletName ?? 'Solana Wallet'}</p>
                  <p className="mt-1 break-all font-mono text-xs text-slate-200">{walletAddress}</p>
                  <p className="mt-2 text-[11px] leading-snug text-slate-500">
                    Your starred sectors are saved per-wallet in this browser (localStorage).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDisconnect();
                    }}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.08]"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Disconnect
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
