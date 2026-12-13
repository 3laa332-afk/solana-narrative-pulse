import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Database,
  ExternalLink,
  Flame,
  Layers,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import Navbar from './components/Navbar.jsx';
import InsightCard from './components/InsightCard.jsx';
import SectorChart, { VolumeShareDonut } from './components/SectorChart.jsx';
import SectorCard from './components/SectorCard.jsx';
import TokenTable from './components/TokenTable.jsx';
import { FALLBACK_SNAPSHOT, deriveSolanaEcosystemStats, fetchTopSolanaTokens, fetchTrackedSectors } from './lib/coingecko.js';
import { analyzeSectors } from './lib/insights.js';
import { connectWallet, disconnectWallet, getSolanaProvider, onAccountChanged } from './lib/wallet.js';
import { formatPct, formatUSD } from './lib/format.js';

const WATCHLIST_PREFIX = 'sector-pulse:watchlist:';
const AUTO_REFRESH_MS = 60_000;

function watchlistKey(address) {
  return `${WATCHLIST_PREFIX}${address ?? 'guest'}`;
}

function loadWatchlist(address) {
  try {
    const raw = window.localStorage.getItem(watchlistKey(address));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveWatchlist(address, ids) {
  try {
    window.localStorage.setItem(watchlistKey(address), JSON.stringify(ids));
  } catch {
    // Storage unavailable — watchlist still works for the session.
  }
}

function SkeletonCard() {
  return (
    <div className="glass-card animate-pulse p-5">
      <div className="h-4 w-32 rounded bg-slate-800" />
      <div className="mt-4 h-8 w-24 rounded bg-slate-800" />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="h-14 rounded-xl bg-slate-800/70" />
        <div className="h-14 rounded-xl bg-slate-800/70" />
      </div>
      <div className="mt-5 h-10 rounded-xl bg-slate-800/70" />
    </div>
  );
}

export default function App() {
  const [sectors, setSectors] = useState([]);
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [source, setSource] = useState('live');
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [notice, setNotice] = useState(null); // { tone: 'warn'|'error'|'info', text }

  const [walletAddress, setWalletAddress] = useState(null);
  const [walletName, setWalletName] = useState(null);
  const [walletBusy, setWalletBusy] = useState(false);
  const [hasWalletProvider, setHasWalletProvider] = useState(false);
  const walletProviderRef = useRef(null);

  const [watchlist, setWatchlist] = useState(() => loadWatchlist(null));

  const analysis = useMemo(
    () => (sectors.length ? analyzeSectors(sectors, tokens) : null),
    [sectors, tokens],
  );

  const loadData = useCallback(async ({ force = false, silent = false } = {}) => {
    if (silent) {
      // background auto-refresh: no spinner
    } else if (force) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [sectorResult, tokenResult] = await Promise.allSettled([
        fetchTrackedSectors({ force }),
        fetchTopSolanaTokens({ force }),
      ]);

      const notices = [];
      let nextSource = 'live';
      let latestFetch = null;

      let fetchedSectors = null;
      let fetchedTokens = null;

      if (sectorResult.status === 'fulfilled') {
        fetchedSectors = sectorResult.value.sectors;
        nextSource = sectorResult.value.source;
        latestFetch = sectorResult.value.fetchedAt;
        if (sectorResult.value.source === 'stale-cache') {
          notices.push('Live request failed — showing the most recent cached CoinGecko data.');
        }
      } else {
        fetchedSectors = FALLBACK_SNAPSHOT.sectors;
        nextSource = 'snapshot';
        notices.push('Could not reach CoinGecko and no cache was available. Showing the offline snapshot — press Refresh when you are back online.');
      }

      if (tokenResult.status === 'fulfilled') {
        fetchedTokens = tokenResult.value.tokens;
        if (!latestFetch || tokenResult.value.fetchedAt > latestFetch) {
          latestFetch = tokenResult.value.fetchedAt;
        }
        if (nextSource !== 'snapshot' && tokenResult.value.source === 'stale-cache' && !notices.length) {
          notices.push('Live token request failed — showing the most recent cached CoinGecko data.');
        }
      } else {
        fetchedTokens = FALLBACK_SNAPSHOT.tokens;
        if (nextSource !== 'snapshot') {
          nextSource = 'snapshot';
          notices.push('Token data fell back to the offline snapshot.');
        }
      }

      // CoinGecko returns null stats for the legacy solana-ecosystem category —
      // derive its aggregate from the live token payload when needed.
      fetchedSectors = deriveSolanaEcosystemStats(fetchedSectors, fetchedTokens);
      setSectors(fetchedSectors);
      setTokens(fetchedTokens);

      setSource(nextSource);
      if (latestFetch) setLastUpdatedAt(latestFetch);
      setNotice(notices.length ? { tone: nextSource === 'snapshot' ? 'warn' : 'info', text: notices.join(' ') } : null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial load + gentle auto-refresh (non-force calls hit the 2-minute cache first,
  // so this stays far below the Demo plan's 30 calls/min limit).
  useEffect(() => {
    loadData();
    const id = window.setInterval(() => loadData({ silent: true }), AUTO_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [loadData]);

  // Wallet: detect providers, restore a previously trusted connection, listen for changes.
  useEffect(() => {
    const detected = getSolanaProvider();
    setHasWalletProvider(Boolean(detected));
    if (!detected) return undefined;

    walletProviderRef.current = detected.provider;
    setWalletName(detected.name);

    let cancelled = false;
    (async () => {
      try {
        const res = await detected.provider.connect({ onlyIfTrusted: true });
        const address = res?.publicKey?.toString() ?? detected.provider.publicKey?.toString();
        if (!cancelled && address) {
          setWalletAddress(address);
          setWalletName(detected.name);
        }
      } catch {
        // Not previously trusted — user can connect manually from the navbar.
      }
    })();

    const unsubscribe = onAccountChanged(detected.provider, (address) => {
      setWalletAddress(address);
      if (!address) setWalletName(detected.name);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Watchlist is scoped per wallet (guest bucket when disconnected).
  useEffect(() => {
    setWatchlist(loadWatchlist(walletAddress));
  }, [walletAddress]);

  const toggleStar = useCallback(
    (sectorId) => {
      setWatchlist((current) => {
        const next = current.includes(sectorId)
          ? current.filter((id) => id !== sectorId)
          : [...current, sectorId];
        saveWatchlist(walletAddress, next);
        return next;
      });
    },
    [walletAddress],
  );

  const handleConnect = useCallback(async () => {
    setWalletBusy(true);
    setNotice(null);
    try {
      const { address, providerName, provider } = await connectWallet();
      walletProviderRef.current = provider;
      setWalletAddress(address);
      setWalletName(providerName);
      setHasWalletProvider(true);
      const unsubscribe = onAccountChanged(provider, (nextAddress) => setWalletAddress(nextAddress));
      walletProviderRef.current._unsubscribe = unsubscribe;
    } catch (err) {
      if (err.code === 'NO_WALLET') {
        setNotice({
          tone: 'warn',
          text: 'No Solana wallet detected in this browser. Install Phantom or Solflare, then connect — your starred sectors are stored per-wallet in localStorage.',
        });
      } else if (err.code === 4001 || /rejected|declined|denied/i.test(err.message ?? '')) {
        setNotice({ tone: 'warn', text: 'Wallet connection was rejected in the extension. You can try again any time from the navbar.' });
      } else {
        setNotice({ tone: 'error', text: `Wallet connection failed: ${err.message ?? 'Unknown error'}` });
      }
    } finally {
      setWalletBusy(false);
    }
  }, []);

  const handleDisconnect = useCallback(async () => {
    await disconnectWallet(walletProviderRef.current);
    setWalletAddress(null);
  }, []);

  const totalVolume = sectors.reduce((sum, s) => sum + s.volume24h, 0);

  return (
    <div id="top" className="min-h-screen bg-slate-950">
      {/* Ambient Solana-gradient glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-40 left-1/2 h-96 w-[720px] -translate-x-1/2 rounded-full bg-violet-600/15 blur-3xl" />
        <div className="absolute right-[-160px] top-1/3 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-[-120px] left-[-120px] h-80 w-80 rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      <Navbar
        walletAddress={walletAddress}
        walletName={walletName}
        hasWalletProvider={hasWalletProvider}
        walletBusy={walletBusy}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onRefresh={() => loadData({ force: true })}
        refreshing={refreshing}
        lastUpdatedAt={lastUpdatedAt}
        source={source}
        watchlistCount={watchlist.length}
      />

      <main className="relative mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Hero */}
        <section className="animate-fade-up">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300">
            <Activity className="h-4 w-4" /> Live Solana ecosystem intelligence
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-black leading-tight text-white sm:text-4xl lg:text-5xl">
            See which Solana narrative is <span className="text-solana-gradient">winning liquidity today</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
            Real-time sector rotation across the Solana ecosystem — meme coins, AI agents, DePIN and tokenized RWAs —
            streamed from CoinGecko, distilled by an on-page insight engine, and ready to share as a daily X thread.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="glass-card px-4 py-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Layers className="h-3.5 w-3.5 text-violet-300" /> Sectors tracked
              </p>
              <p className="mt-1.5 text-2xl font-black text-white">{sectors.length || '—'}</p>
              <p className="text-xs text-slate-500">CoinGecko categories</p>
            </div>
            <div className="glass-card px-4 py-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Database className="h-3.5 w-3.5 text-sky-300" /> Combined volume 24h
              </p>
              <p className="mt-1.5 text-2xl font-black text-white">{sectors.length ? formatUSD(totalVolume) : '—'}</p>
              <p className="text-xs text-slate-500">Across tracked sectors</p>
            </div>
            <div className="glass-card px-4 py-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Flame className="h-3.5 w-3.5 text-emerald-300" /> Leading sector
              </p>
              <p className="mt-1.5 truncate text-2xl font-black text-white">{analysis?.leading?.name ?? '—'}</p>
              <p className="text-xs text-slate-500">
                {analysis?.leading ? `${formatPct(analysis.leading.marketCapChange24h)} / 24h` : 'Awaiting live data'}
              </p>
            </div>
            <div className="glass-card px-4 py-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Cap-weighted move
              </p>
              <p className={`mt-1.5 text-2xl font-black ${analysis && analysis.weightedChange >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                {analysis ? formatPct(analysis.weightedChange) : '—'}
              </p>
              <p className="text-xs text-slate-500">{analysis?.breadth ?? 'Breadth unavailable'}</p>
            </div>
          </div>
        </section>

        {/* Notice banner (offline / wallet / cache) */}
        {notice && (
          <div
            role="status"
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
              notice.tone === 'error'
                ? 'border-rose-400/40 bg-rose-500/10 text-rose-100'
                : notice.tone === 'warn'
                  ? 'border-amber-300/40 bg-amber-400/10 text-amber-100'
                  : 'border-sky-400/30 bg-sky-500/10 text-sky-100'
            }`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="flex-1 leading-relaxed">{notice.text}</p>
            {notice.tone === 'warn' && notice.text.startsWith('No Solana wallet') && (
              <span className="flex shrink-0 items-center gap-2">
                <a href="https://phantom.app/download" target="_blank" rel="noreferrer" className="flex items-center gap-1 font-bold underline underline-offset-2 hover:opacity-80">
                  Phantom <ExternalLink className="h-3 w-3" />
                </a>
                <a href="https://solflare.com/download" target="_blank" rel="noreferrer" className="flex items-center gap-1 font-bold underline underline-offset-2 hover:opacity-80">
                  Solflare <ExternalLink className="h-3 w-3" />
                </a>
              </span>
            )}
            <button type="button" onClick={() => setNotice(null)} className="shrink-0 rounded p-0.5 opacity-70 transition hover:opacity-100" aria-label="Dismiss notice">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Insight engine */}
        <InsightCard analysis={analysis} sectors={sectors} />

        {/* Sector cards */}
        <section aria-label="Solana sectors">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-white">Solana Sectors</h2>
              <p className="mt-1 text-sm text-slate-400">
                Star a sector to watchlist it. {walletAddress ? 'Saved under your connected wallet.' : 'Connect a wallet to scope your watchlist per address — guest stars are saved locally too.'}
              </p>
            </div>
            {watchlist.length > 0 && (
              <span className="rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1.5 text-xs font-bold text-amber-200">
                {watchlist.length} starred
              </span>
            )}
          </div>

          {loading && sectors.length === 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {sectors.map((sector) => (
                <SectorCard
                  key={sector.id}
                  sector={sector}
                  isLeading={analysis?.leading?.id === sector.id}
                  volumeSharePct={totalVolume > 0 ? (sector.volume24h / totalVolume) * 100 : 0}
                  starred={watchlist.includes(sector.id)}
                  onToggleStar={toggleStar}
                />
              ))}
            </div>
          )}
        </section>

        {/* Charts */}
        {sectors.length > 0 && (
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <SectorChart sectors={sectors} />
            </div>
            <VolumeShareDonut sectors={sectors} />
          </div>
        )}

        {/* Top tokens */}
        <TokenTable tokens={tokens} />

        {/* How it works strip */}
        <section className="glass-card grid gap-6 p-5 sm:p-7 md:grid-cols-3" aria-label="How it works">
          <div>
            <p className="flex items-center gap-2 text-sm font-extrabold text-white">
              <Database className="h-4 w-4 text-sky-300" /> 1 · CoinGecko data, cached kindly
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Category rotation from <span className="font-mono text-xs text-slate-300">/coins/categories</span> plus the top 20 Solana tokens by volume
              from <span className="font-mono text-xs text-slate-300">/coins/markets</span>. Every response is cached in localStorage for 2 minutes,
              keeping usage far below the Demo plan&apos;s 30 calls/minute.
            </p>
          </div>
          <div>
            <p className="flex items-center gap-2 text-sm font-extrabold text-white">
              <Sparkles className="h-4 w-4 text-violet-300" /> 2 · Insight Engine narrative
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              The engine ranks sectors by 24h cap change and turnover, measures breadth, and writes the brief you see above —
              then formats it into a ready-to-post X thread with one click.
            </p>
          </div>
          <div>
            <p className="flex items-center gap-2 text-sm font-extrabold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-300" /> 3 · Wallet-scoped watchlist
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Connect Phantom, Solflare, or any Solana wallet via the injected provider. Starred sectors persist in localStorage,
              scoped to your wallet address, so your rotation watchlist is always one click away.
            </p>
          </div>
        </section>

        {/* Footer / attribution */}
        <footer className="border-t border-white/[0.06] pb-4 pt-6 text-center">
          <p className="flex flex-wrap items-center justify-center gap-1.5 text-sm text-slate-400">
            <span>Data provided by</span>
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 font-bold text-emerald-300 underline decoration-emerald-300/40 underline-offset-4 transition hover:text-emerald-200"
            >
              CoinGecko <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <span aria-hidden="true">·</span>
            <span>Free Demo API</span>
            <span aria-hidden="true">·</span>
            <span>Built for the CoinGecko × Superteam Long Tail Hackathon</span>
          </p>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-slate-600">
            <Wallet className="h-3.5 w-3.5" />
            Solana Narrative &amp; Sector Pulse · Not financial advice · Sector metrics are 24h rolling CoinGecko category aggregates.
          </p>
        </footer>
      </main>
    </div>
  );
}
