import { Flame, Star, TrendingDown, TrendingUp } from 'lucide-react';
import { formatPct, formatUSD } from '../lib/format.js';

export default function SectorCard({ sector, isLeading, volumeSharePct, starred, onToggleStar }) {
  const positive = sector.marketCapChange24h >= 0;

  return (
    <article
      className={`glass-card animate-fade-up relative overflow-hidden p-5 transition hover:border-white/25 ${
        isLeading ? 'border-emerald-400/40 shadow-[0_0_36px_rgba(20,241,149,0.12)]' : ''
      }`}
    >
      {isLeading && (
        <span className="absolute right-0 top-0 flex items-center gap-1 rounded-bl-xl bg-emerald-400 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-slate-950">
          <Flame className="h-3 w-3" /> Leading
        </span>
      )}

      <div className="flex items-start justify-between gap-3 pr-16">
        <div>
          <h3 className="text-base font-extrabold text-white">{sector.fullName ?? sector.name}</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            {sector.volume24h > 0 ? `${volumeSharePct.toFixed(1)}% of tracked volume` : 'CoinGecko category'}
          </p>
          {sector.derived && (
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-sky-300/80">
              Derived from top-20 Solana tokens
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-end gap-2">
        <span className={`flex items-center gap-1 text-2xl font-black ${positive ? 'text-emerald-300' : 'text-rose-300'}`}>
          {positive ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
          {formatPct(sector.marketCapChange24h)}
        </span>
        <span className="pb-1 text-xs font-medium text-slate-500">24h mcap change</span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl border border-white/[0.06] bg-slate-900/50 px-3 py-2.5">
          <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Market Cap</dt>
          <dd className="mt-0.5 font-mono font-bold text-slate-100">{formatUSD(sector.marketCap)}</dd>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-slate-900/50 px-3 py-2.5">
          <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">24h Volume</dt>
          <dd className="mt-0.5 font-mono font-bold text-slate-100">{formatUSD(sector.volume24h)}</dd>
        </div>
      </dl>

      {sector.topCoins?.length > 0 && (
        <div className="mt-4 flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Top coins</span>
          <div className="flex -space-x-2">
            {sector.topCoins.slice(0, 3).map((coin) => (
              <img
                key={coin.id}
                src={coin.image}
                alt={coin.name}
                title={`${coin.name} (${(coin.symbol ?? '').toUpperCase()})`}
                className="h-7 w-7 rounded-full border-2 border-slate-950 bg-slate-800 object-cover"
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ))}
          </div>
          <span className="truncate text-xs text-slate-400">
            {sector.topCoins.slice(0, 3).map((c) => (c.symbol ?? '').toUpperCase()).join(' · ')}
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={() => onToggleStar(sector.id)}
        aria-pressed={starred}
        className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
          starred
            ? 'bg-amber-300 text-slate-950 hover:bg-amber-200'
            : 'border border-white/15 bg-white/[0.04] text-slate-100 hover:bg-white/[0.09]'
        }`}
      >
        <Star className={`h-4 w-4 ${starred ? 'fill-slate-950' : ''}`} />
        {starred ? 'Watchlisted' : 'Star / Watchlist Sector'}
      </button>
    </article>
  );
}
