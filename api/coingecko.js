/**
 * Vercel Serverless Function — CoinGecko API proxy.
 *
 * Why: the CoinGecko Demo key must never ship in the client bundle
 * (Vite inlines every VITE_* variable). In production the browser calls
 * this same-origin function, and only here — server-side — is the key
 * attached as the `x-cg-demo-api-key` header.
 *
 * Server env (Vercel Project Settings → Environment Variables — NOT VITE_-prefixed):
 *   COINGECKO_API_KEY=<your CoinGecko Free Demo API key>
 * For full-stack local dev the variable can also live in .env.local and
 * the function can be exercised with `vercel dev`.
 *
 * Usage (from the client, see src/lib/coingecko.js):
 *   GET /api/coingecko?path=/coins/categories
 *   GET /api/coingecko?path=/coins/markets%3Fvs_currency%3Dusd%26category%3Dsolana-ecosystem%26...
 * Extra top-level query params are merged into (and override) the target.
 *
 * Security hardening:
 *   - GET only
 *   - strict allowlist of upstream paths (only the two endpoints this app uses)
 *   - upstream origin pinned to https://api.coingecko.com (no open proxy)
 *   - short edge cache (s-maxage) instead of hammering the 30 calls/min Demo limit
 */

const UPSTREAM_BASE_URL = 'https://api.coingecko.com/api/v3';

const ALLOWED_PATHS = new Set(['/coins/categories', '/coins/markets']);

export default async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed. Use GET.' });
  }

  // Server-only secret — deliberately the non-VITE_ variable, which Vite
  // never inlines into the browser bundle.
  const apiKey = process.env.COINGECKO_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'COINGECKO_API_KEY is not configured on the server. Set it in Vercel Environment Variables (Production).',
    });
  }

  let requestUrl;
  try {
    requestUrl = new URL(req.url || '', `http://${req.headers?.host || 'localhost'}`);
  } catch {
    return res.status(400).json({ error: 'Invalid request URL.' });
  }

  const rawPath = requestUrl.searchParams.get('path');
  if (!rawPath) {
    return res.status(400).json({
      error: 'Missing required "path" query parameter, e.g. /api/coingecko?path=/coins/categories',
    });
  }

  const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;

  let target;
  try {
    // Concatenate (not URL-resolve): an absolute path would drop the /api/v3 prefix.
    target = new URL(`${UPSTREAM_BASE_URL}${normalizedPath}`);
  } catch {
    return res.status(400).json({ error: 'Invalid "path" parameter.' });
  }

  // Pin the upstream origin and enforce the endpoint allowlist (anti open-proxy).
  const upstreamPath = target.pathname.replace(/^\/api\/v3/, '');
  if (target.origin !== new URL(UPSTREAM_BASE_URL).origin || !ALLOWED_PATHS.has(upstreamPath)) {
    return res.status(403).json({ error: `Path not allowed: ${upstreamPath}` });
  }

  // Merge any additional top-level query params (overriding those in `path`).
  for (const [key, value] of requestUrl.searchParams.entries()) {
    if (key !== 'path') target.searchParams.set(key, value);
  }

  try {
    const upstream = await fetch(target.toString(), {
      headers: {
        accept: 'application/json',
        'x-cg-demo-api-key': apiKey,
      },
    });

    const body = await upstream.json().catch(() => null);

    res.setHeader(
      'Cache-Control',
      upstream.ok ? 'public, s-maxage=60, stale-while-revalidate=120' : 'no-store',
    );

    return res.status(upstream.status).json(
      body ?? { error: `CoinGecko upstream returned HTTP ${upstream.status} with no JSON body.` },
    );
  } catch (err) {
    return res.status(502).json({
      error: 'Failed to reach CoinGecko.',
      detail: err?.message ?? 'Unknown error',
    });
  }
}
