/**
 * CoinGecko Free Demo API data layer.
 *
 * Key handling (production-safe):
 * - Production builds call the same-origin Vercel proxy at `/api/coingecko`,
 *   which attaches the server-only `COINGECKO_API_KEY` as the
 *   `x-cg-demo-api-key` header (see api/coingecko.js). The key never appears
 *   in the client bundle.
 * - Only local `vite dev` (`import.meta.env.DEV`) calls CoinGecko directly,
 *   using `import.meta.env.VITE_COINGECKO_API_KEY` from .env.local
 *   (gitignored, never committed). That branch is dead-code-eliminated from
 *   production builds.
 *
 * - Rate-limit friendly: every response is cached in localStorage for 2 minutes.
 *   The Demo plan allows 30 calls/min; a normal page load uses at most 2 calls
 *   and subsequent refreshes within the TTL make zero network requests.
 * - Graceful degradation: fresh cache -> network -> stale cache -> bundled snapshot.
 */

export const COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3';

/** Same-origin Vercel Serverless Function proxy used in production. */
export const COINGECKO_PROXY_URL = '/api/coingecko';

const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes
const REQUEST_TIMEOUT_MS = 15000;

const CATEGORIES_CACHE_KEY = 'sector-pulse:cache:categories:v1';
const MARKETS_CACHE_KEY = 'sector-pulse:cache:markets:v1';

/** Category ids we track (CoinGecko category taxonomy). */
export const TRACKED_CATEGORY_IDS = [
  'solana-ecosystem',
  'solana-meme-coins',
  'ai-agents',
  'depin',
  'real-world-assets-rwa',
];

/** Short display names so chart axes stay readable. */
const SHORT_NAMES = {
  'solana-ecosystem': 'Solana Ecosystem',
  'solana-meme-coins': 'Meme Coins',
  'ai-agents': 'AI Agents',
  depin: 'DePIN',
  'real-world-assets-rwa': 'RWA',
};

function readCache(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.ts !== 'number' || !('data' in parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(key, data) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // localStorage full / unavailable (private mode) — app still works live.
  }
}

/**
 * Build the request for a CoinGecko path:
 * - Production: same-origin proxy `/api/coingecko?path=<encoded path>` —
 *   the serverless function adds the secret `COINGECKO_API_KEY` header.
 * - Local `vite dev` only: direct call to CoinGecko with the dev-only
 *   `VITE_COINGECKO_API_KEY` from .env.local. `import.meta.env.DEV` is
 *   statically false in production builds, so this branch (and any key
 *   value) is eliminated from the shipped bundle.
 */
function buildCoinGeckoRequest(path) {
  if (import.meta.env.DEV) {
    const headers = { accept: 'application/json' };
    const devApiKey = import.meta.env.VITE_COINGECKO_API_KEY;
    if (devApiKey) {
      headers['x-cg-demo-api-key'] = devApiKey;
    }
    return { url: `${COINGECKO_BASE_URL}${path}`, headers };
  }

  return {
    url: `${COINGECKO_PROXY_URL}?path=${encodeURIComponent(path)}`,
    headers: { accept: 'application/json' },
  };
}

async function fetchJson(path) {
  const { url, headers } = buildCoinGeckoRequest(path);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers,
      signal: controller.signal,
    });
    if (res.status === 429) {
      throw new Error('CoinGecko rate limit reached (30 calls/min on Demo plan). Showing the most recent cached data.');
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      const detail = body?.error ? `: ${body.error}` : '';
      throw new Error(`CoinGecko request failed (HTTP ${res.status}) for ${path}${detail}`);
    }
    return await res.json();
  } finally {
    window.clearTimeout(timeout);
  }
}

/**
 * Fetch JSON with a 2-minute localStorage cache.
 * Returns { data, source: 'live' | 'cache' | 'stale-cache', fetchedAt }.
 */
async function fetchCached(path, cacheKey, { force = false } = {}) {
  const cached = readCache(cacheKey);
  const isFresh = cached && Date.now() - cached.ts < CACHE_TTL_MS;

  if (isFresh && !force) {
    return { data: cached.data, source: 'cache', fetchedAt: cached.ts };
  }

  try {
    const data = await fetchJson(path);
    writeCache(cacheKey, data);
    return { data, source: 'live', fetchedAt: Date.now() };
  } catch (err) {
    if (cached) {
      return { data: cached.data, source: 'stale-cache', fetchedAt: cached.ts, error: err };
    }
    throw err;
  }
}

function normalizeCategory(raw) {
  return {
    id: raw.id,
    name: SHORT_NAMES[raw.id] ?? raw.name,
    fullName: raw.name,
    marketCap: raw.market_cap ?? 0,
    marketCapChange24h: raw.market_cap_change_24h ?? 0,
    volume24h: raw.volume_24h ?? 0,
    topCoins: (raw.top_3_coins ?? []).map((coin) => ({
      id: coin.id,
      name: coin.name,
      symbol: coin.symbol,
      image: coin.thumb ?? coin.large ?? coin.small ?? '',
    })),
    updatedAt: raw.updated_at ?? null,
  };
}

function normalizeToken(raw) {
  return {
    id: raw.id,
    name: raw.name,
    symbol: (raw.symbol ?? '').toUpperCase(),
    image: raw.image ?? '',
    currentPrice: raw.current_price ?? 0,
    marketCap: raw.market_cap ?? 0,
    marketCapRank: raw.market_cap_rank ?? null,
    totalVolume: raw.total_volume ?? 0,
    priceChange24hPct: raw.price_change_percentage_24h ?? 0,
    sparkline: raw.sparkline_in_7d?.price ?? [],
  };
}

export async function fetchTrackedSectors({ force = false } = {}) {
  const { data, source, fetchedAt } = await fetchCached('/coins/categories', CATEGORIES_CACHE_KEY, { force });

  const byId = new Map((Array.isArray(data) ? data : []).map((c) => [c.id, c]));

  const sectors = TRACKED_CATEGORY_IDS.map((id) => {
    const raw = byId.get(id);
    if (!raw) return null;
    return normalizeCategory(raw);
  }).filter(Boolean);

  // Defensive fallback: if CoinGecko renames a category id, match by fuzzy name.
  if (sectors.length < TRACKED_CATEGORY_IDS.length && Array.isArray(data)) {
    const foundIds = new Set(sectors.map((s) => s.id));
    const fuzzy = (predicate) => data.find((c) => !foundIds.has(c.id) && predicate(c));
    const missing = TRACKED_CATEGORY_IDS.filter((id) => !foundIds.has(id));
    for (const id of missing) {
      let match = null;
      if (id === 'depin') match = fuzzy((c) => /depin|decentralized physical/i.test(c.name ?? c.id));
      if (id === 'real-world-assets-rwa') match = fuzzy((c) => /real.world|tokenized/i.test(c.name ?? c.id));
      if (id === 'ai-agents') match = fuzzy((c) => /ai agent/i.test(c.name ?? c.id));
      if (id === 'solana-meme-coins') match = fuzzy((c) => /solana.*meme|meme.*solana/i.test(c.name ?? c.id));
      if (match) sectors.push(normalizeCategory(match));
    }
  }

  return { sectors, source, fetchedAt };
}

/**
 * CoinGecko returns null market-cap / volume stats for the legacy
 * `solana-ecosystem` category. Derive the sector aggregate from the
 * top-20-by-volume Solana tokens instead (market-cap sum dominates via SOL,
 * change is market-cap weighted). Flagged `derived: true` so the UI can label it.
 */
export function deriveSolanaEcosystemStats(sectors, tokens) {
  if (!Array.isArray(sectors) || !Array.isArray(tokens) || tokens.length === 0) return sectors;
  return sectors.map((sector) => {
    if (sector.id !== 'solana-ecosystem') return sector;
    if (sector.marketCap > 0 && sector.volume24h > 0) return sector;

    const marketCap = tokens.reduce((sum, t) => sum + (t.marketCap ?? 0), 0);
    const volume24h = tokens.reduce((sum, t) => sum + (t.totalVolume ?? 0), 0);
    const weightedChange = marketCap > 0
      ? tokens.reduce((sum, t) => sum + (t.priceChange24hPct ?? 0) * (t.marketCap ?? 0), 0) / marketCap
      : 0;

    return {
      ...sector,
      marketCap,
      volume24h,
      marketCapChange24h: weightedChange,
      topCoins: sector.topCoins?.length
        ? sector.topCoins
        : tokens.slice(0, 3).map((t) => ({ id: t.id, name: t.name, symbol: t.symbol, image: t.image })),
      derived: true,
    };
  });
}

export async function fetchTopSolanaTokens({ force = false } = {}) {
  const path =
    '/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=20&sparkline=true&price_change_percentage=24h';
  const { data, source, fetchedAt } = await fetchCached(path, MARKETS_CACHE_KEY, { force });
  const tokens = (Array.isArray(data) ? data : []).map(normalizeToken);
  return { tokens, source, fetchedAt };
}

/**
 * Bundled snapshot used only if the network is unavailable AND no cache exists
 * (e.g. first visit while offline / API down). Clearly labelled in the UI.
 * Figures are illustrative and will be replaced by live data on the next load.
 */
export const FALLBACK_SNAPSHOT = {
  sectors: [
    { id: 'solana-ecosystem', name: 'Solana Ecosystem', fullName: 'Solana Ecosystem', marketCap: 118_400_000_000, marketCapChange24h: 3.42, volume24h: 5_920_000_000, topCoins: [], updatedAt: null },
    { id: 'solana-meme-coins', name: 'Meme Coins', fullName: 'Solana Meme Coins', marketCap: 9_840_000_000, marketCapChange24h: 8.17, volume24h: 3_410_000_000, topCoins: [], updatedAt: null },
    { id: 'ai-agents', name: 'AI Agents', fullName: 'AI Agents', marketCap: 4_260_000_000, marketCapChange24h: 5.64, volume24h: 812_000_000, topCoins: [], updatedAt: null },
    { id: 'depin', name: 'DePIN', fullName: 'DePIN', marketCap: 6_140_000_000, marketCapChange24h: 1.28, volume24h: 468_000_000, topCoins: [], updatedAt: null },
    { id: 'real-world-assets-rwa', name: 'RWA', fullName: 'Real World Assets (RWA)', marketCap: 3_480_000_000, marketCapChange24h: -0.84, volume24h: 196_000_000, topCoins: [], updatedAt: null },
  ],
  tokens: [
    { id: 'solana', name: 'Solana', symbol: 'SOL', image: '', currentPrice: 214.32, marketCap: 104_200_000_000, marketCapRank: 5, totalVolume: 3_860_000_000, priceChange24hPct: 3.1, sparkline: [] },
    { id: 'jupiter-exchange-solana', name: 'Jupiter', symbol: 'JUP', image: '', currentPrice: 0.8234, marketCap: 2_610_000_000, marketCapRank: 58, totalVolume: 142_000_000, priceChange24hPct: 4.6, sparkline: [] },
    { id: 'raydium', name: 'Raydium', symbol: 'RAY', image: '', currentPrice: 4.912, marketCap: 1_340_000_000, marketCapRank: 96, totalVolume: 98_500_000, priceChange24hPct: 2.8, sparkline: [] },
    { id: 'jito-governance-token', name: 'Jito', symbol: 'JTO', image: '', currentPrice: 2.184, marketCap: 742_000_000, marketCapRank: 131, totalVolume: 41_200_000, priceChange24hPct: 5.9, sparkline: [] },
    { id: 'bonk', name: 'Bonk', symbol: 'BONK', image: '', currentPrice: 0.00003124, marketCap: 2_180_000_000, marketCapRank: 69, totalVolume: 286_000_000, priceChange24hPct: 9.4, sparkline: [] },
  ],
};
