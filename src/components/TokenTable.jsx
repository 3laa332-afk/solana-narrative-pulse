import { ArrowUpRight, Coins } from 'lucide-react';
import { formatNumber, formatPct, formatPrice, formatUSD } from '../lib/format.js';
import Sparkline from './Sparkline.jsx';

export default function TokenTable({ tokens }) {
  if (!tokens?.length) return null;

  return (
    <section className="glass-card animate-fade-up overflow-hidden" aria-label="Top Solana ecosystem tokens by volume">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-3 pt-5 sm:px-7 sm:pt-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Coins className="h-5 w-5 text-emerald-300" />
            Top Solana Ecosystem Tokens
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Ranked by 24h trading volume via CoinGecko <span className="font-mono text-xs text-slate-500">/coins/markets?category=solana-ecosystem</span>
          </p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-slate-300">
          {tokens.length} tokens
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-y border-white/[0.06] bg-slate-900/60 text-[11px] uppercase tracking-wider text-slate-400">
              <th scope="col" className="px-5 py-3 font-bold sm:px-7">#</th>
              <th scope="col" className="px-3 py-3 font-bold">Asset</th>
              <th scope="col" className="px-3 py-3 text-right font-bold">Price</th>
              <th scope="col" className="px-3 py-3 text-right font-bold">24h %</th>
              <th scope="col" className="hidden px-3 py-3 text-center font-bold lg:table-cell">7d Trend</th>
              <th scope="col" className="px-3 py-3 text-right font-bold">Volume 24h</th>
              <th scope="col" className="hidden px-3 py-3 text-right font-bold md:table-cell">Market Cap</th>
              <th scope="col" className="px-5 py-3 text-right font-bold sm:px-7"><span className="sr-only">CoinGecko</span></th>
            </tr>
          </thead>
          <tbody>
            {tokens.map((token, index) => {
              const positive = token.priceChange24hPct >= 0;
              return (
                <tr key={token.id} className="border-b border-white/[0.04] transition last:border-0 hover:bg-white/[0.03]">
                  <td className="px-5 py-3 font-mono text-slate-500 sm:px-7">{token.marketCapRank ?? index + 1}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      {token.image ? (
                        <img src={token.image} alt="" className="h-8 w-8 rounded-full bg-slate-800 object-cover" loading="lazy" />
                      ) : (
                        <span className="bg-solana-gradient flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-black text-white">
                          {token.symbol.slice(0, 2)}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-white">{token.name}</span>
                        <span className="block text-xs font-semibold text-slate-500">{token.symbol}</span>
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold text-slate-100">
                    {formatPrice(token.currentPrice)}
                  </td>
                  <td className={`whitespace-nowrap px-3 py-3 text-right font-mono font-bold ${positive ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {formatPct(token.priceChange24hPct)}
                  </td>
                  <td className="hidden px-3 py-3 lg:table-cell">
                    <div className="flex justify-center">
                      <Sparkline data={token.sparkline} positive={positive} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-slate-200">{formatUSD(token.totalVolume)}</td>
                  <td className="hidden whitespace-nowrap px-3 py-3 text-right font-mono text-slate-400 md:table-cell">
                    {token.marketCap ? formatUSD(token.marketCap) : formatNumber(token.marketCap)}
                  </td>
                  <td className="px-5 py-3 text-right sm:px-7">
                    <a
                      href={`https://www.coingecko.com/en/coins/${token.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-slate-200 transition hover:border-emerald-300/40 hover:text-emerald-200"
                      aria-label={`View ${token.name} on CoinGecko`}
                    >
                      CG <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
