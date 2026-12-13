# Solana Narrative & Sector Pulse

> **Live demo:** [https://solana-narrative-pulse-theta.vercel.app/](https://solana-narrative-pulse-theta.vercel.app/)

**Live Solana ecosystem sector-rotation analytics — built with the CoinGecko API for the CoinGecko × Superteam Long Tail Hackathon.**

Every day, liquidity rotates between Solana narratives: meme coins catch fire, AI agents trend, DePIN grinds, RWAs quietly accumulate. **Solana Narrative & Sector Pulse** turns raw CoinGecko category data into an instant answer to one question: *which Solana sector is winning liquidity rotation today — and why?*

The app fetches live market data for five key Solana ecosystem categories, visualizes 24h market-cap momentum against trading volume, auto-generates an **AI Market Narrative Brief** with a one-click **"Copy Daily X Thread"** export, and lets you connect a Solana wallet (Phantom / Solflare) to star and watchlist your favorite sectors.

> Data provided by [CoinGecko](https://www.coingecko.com/en/api) · Free Demo API · Not financial advice.

---

## Table of Contents

- [Screenshots](#screenshots)
- [Project Overview](#project-overview)
- [Features](#features)
- [Setup & Installation](#setup--installation)
  - [Deploying to Vercel (production proxy)](#5-deploying-to-vercel-production)
- [How CoinGecko API is used](#how-coingecko-api-is-used)
- [How Solana is used](#how-solana-is-used)
- [Insight Engine](#insight-engine)
- [Rate-limit strategy & caching](#rate-limit-strategy--caching)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Security](#security)
- [Roadmap](#roadmap)
- [License & attribution](#license--attribution)

---

## Screenshots

## Screenshots

![Dashboard hero — KPIs, AI Market Narrative Brief and sector cards](docs/screenshots/hero.png)

*Dashboard hero: live KPIs, the Insight Engine's AI Market Narrative Brief (with one-click "Copy Daily X Thread"), and the five Solana sector cards.*

![Sector momentum vs liquidity charts](docs/screenshots/charts.png)

*Interactive dual-axis chart comparing 24h market-cap change (%) with 24h trading volume across Solana sectors (switchable Bar / Area / Both views), plus the volume-share donut.*

![Top Solana tokens table](docs/screenshots/tokens.png)

*Top Solana ecosystem tokens by 24h volume from CoinGecko `/coins/markets` — price, 24h %, 7-day sparkline, volume and market cap.*

---

## Project Overview

| | |
|---|---|
| **Hackathon** | CoinGecko × Superteam Long Tail Hackathon |
| **Concept** | A "narrative pulse" dashboard for the Solana long tail: track where liquidity is rotating across Solana's hottest categories in real time, and turn it into a shareable daily brief. |
| **Problem** | Solana has hundreds of category-level narratives (memecoins, AI agents, DePIN, RWA…). Traders and analysts drown in raw coin lists. What matters is *sector-level* momentum and turnover — which narrative is attracting capital *today*. |
| **Solution** | Aggregate CoinGecko's category endpoints for the Solana ecosystem into sector cards, a momentum-vs-liquidity chart, a volume-share donut, and a top-tokens leaderboard — then let an on-page Insight Engine explain the rotation in plain language and export it to X. |
| **Audience** | Solana traders, narrative analysts, content creators posting daily market threads, and Superteam community members. |

### Categories tracked

| CoinGecko category id | Display name |
|---|---|
| `solana-ecosystem` | Solana Ecosystem |
| `solana-meme-coins` | Meme Coins |
| `ai-agents` | AI Agents |
| `depin` | DePIN |
| `real-world-assets-rwa` | RWA |

---

## Features

- **Live sector dashboard** — five Solana category cards with 24h market-cap change, market cap, 24h volume, volume share, and top-3 coin avatars from CoinGecko.
- **Momentum vs. Liquidity chart** — interactive dual-axis ComposedChart (Recharts) comparing **24h Market Cap Change (%)** (bars, green/rose by sign) with **24h Trading Volume** (gradient area). Switchable Bar / Area / Both modes with a rich hover tooltip.
- **Volume-share donut** — where today's order flow concentrates across sectors.
- **Top Solana tokens table** — top 20 tokens in `solana-ecosystem` by 24h volume (`/coins/markets`), with price, 24h %, 7-day sparkline, volume, market cap, and deep links to each coin on CoinGecko.
- **Insight Engine (AI Market Narrative Brief)** — automatically analyzes the fetched numbers and writes a brief naming the leading sector, breadth, turnover concentration, and the laggard — no manual writing required.
- **Copy Daily X Thread** — one click formats live stats (leaderboard, breadth, volume, takeaway, hashtags, CoinGecko credit) into a ready-to-post X thread on your clipboard.
- **Solana wallet connect** — navbar button detects Phantom / Solflare / any injected Solana wallet (`window.solana`), connects, shows the truncated address, handles account changes and disconnects.
- **Star / Watchlist sectors** — star any sector card; stars persist in `localStorage`, scoped per wallet address (with a guest bucket before connecting).
- **Rate-limit friendly** — 2-minute `localStorage` cache + stale-cache fallback + bundled offline snapshot, keeping usage far under the Demo plan's 30 calls/min.
- **Dark-mode, high-end UI** — Solana purple→green gradient accents, glassmorphism cards, ambient glows, Lucide icons throughout, fully responsive.

---

## Setup & Installation

### Prerequisites

- [Node.js](https://nodejs.org/) 18+ (20+ recommended) and npm
- A free [CoinGecko Demo API key](https://www.coingecko.com/en/api) (Demo plan)
- *(Optional)* Phantom or Solflare browser extension for wallet features

### 1. Clone & install

```bash
git clone https://github.com/<your-username>/solana-narrative-sector-pulse.git
cd solana-narrative-sector-pulse
npm install
```

### 2. Configure your API key

Copy the example env file and add your real Demo key:

```bash
# Windows (PowerShell)
Copy-Item .env.example .env.local

# macOS / Linux
cp .env.example .env.local
```

Then edit `.env.local` — it holds **two** variables with different scopes:

```env
# Server-only (used by api/coingecko.js under `vercel dev`; in real
# production this lives in Vercel Environment Variables instead — see below)
COINGECKO_API_KEY=your_coingecko_demo_api_key_here

# Local `vite dev` ONLY (direct browser→CoinGecko calls)
VITE_COINGECKO_API_KEY=your_coingecko_demo_api_key_here
```

> `.env.local` is listed in `.gitignore` and will **never** be committed.
>
> **How the key reaches CoinGecko depends on the environment:**
> - **`npm run dev` (local):** the browser calls `https://api.coingecko.com/api/v3` directly with the `x-cg-demo-api-key` header taken from `VITE_COINGECKO_API_KEY`. This branch exists only in dev builds.
> - **Production (Vercel):** the browser calls the same-origin proxy `/api/coingecko?path=…`; the serverless function in `api/coingecko.js` reads the server-only `COINGECKO_API_KEY` (no `VITE_` prefix) and forwards to CoinGecko with the header. The key is never inlined into the client bundle.

### 3. Run the dev server

```bash
npm run dev
```

Open the printed URL (default: `http://localhost:5173`).

> Full-stack local alternative: run `npx vercel dev` instead — it serves Vite **and** the `/api/coingecko` function locally (using `COINGECKO_API_KEY` from `.env.local`), exercising the exact production code path.

### 4. Production build

```bash
npm run build      # outputs to dist/
npm run preview    # preview the production build locally
```

### Environment variables

| Variable | Where it's set | Required | Description |
|---|---|---|---|
| `COINGECKO_API_KEY` | **Vercel** Project → Settings → Environment Variables (Production) — server-only, no `VITE_` prefix | Yes, in production | Read only by `api/coingecko.js`; forwarded to CoinGecko as the `x-cg-demo-api-key` header. Never shipped to the browser. |
| `VITE_COINGECKO_API_KEY` | `.env.local` (gitignored) | Yes, for local `vite dev` | Dev-only direct-call fallback. **Do not set this in Vercel production** — Vite would inline it into the public bundle. The production code path ignores it and uses the proxy. |

Without any live key the app still renders from its 2-minute cache / offline snapshot (labelled in the UI).

### 5. Deploying to Vercel (production)

The repo is a standard Vite + Vercel Functions project — no `vercel.json` needed; Vercel auto-detects the framework and the `api/` functions.

1. Import the repo at [vercel.com/new](https://vercel.com/new) (Framework Preset: Vite; defaults are fine).
2. In **Settings → Environment Variables**, add `COINGECKO_API_KEY` (Production) with your CoinGecko Free Demo key. **Do not** add any `VITE_`-prefixed key.
3. Deploy. The client bundle calls `/api/coingecko?path=…`; the function in `api/coingecko.js` attaches the key server-side and forwards to `https://api.coingecko.com/api/v3`. Verify in the deployed bundle (View Source / DevTools → Network) that requests go to `/api/coingecko` and no key string appears in the JS.

---

## How CoinGecko API is used

Upstream base URL: `https://api.coingecko.com/api/v3` — every upstream request carries the header `x-cg-demo-api-key: <COINGECKO_API_KEY>`.

**Request flow (production):**

```
Browser ──GET /api/coingecko?path=/coins/categories──▶ api/coingecko.js (Vercel Function)
                                                              │  reads COINGECKO_API_KEY (server-only)
                                                              │  adds x-cg-demo-api-key header
                                                              ▼
                                            https://api.coingecko.com/api/v3/coins/categories
```

- The client (`src/lib/coingecko.js`) picks the transport by build mode: **`import.meta.env.DEV` (local `vite dev`)** → direct CoinGecko call with `VITE_COINGECKO_API_KEY` from `.env.local`; **production builds** → `/api/coingecko?path=<encoded CoinGecko path>`. The dev branch is dead-code-eliminated from production bundles, so no key ever ships to browsers.
- The proxy (`api/coingecko.js`) is hardened against open-proxy abuse: **GET only**, the upstream origin is pinned to `api.coingecko.com`, and only an allowlist of paths (`/coins/categories`, `/coins/markets`) is forwarded. Responses are edge-cached for 60s (`s-maxage=60, stale-while-revalidate=120`) on top of the client's 2-minute `localStorage` cache.
- The endpoint examples below show the **upstream** CoinGecko requests the proxy makes (identical in dev, where the browser calls them directly).

### Endpoint 1 — Sector rotation (`GET /coins/categories`)

```http
GET https://api.coingecko.com/api/v3/coins/categories
x-cg-demo-api-key: YOUR_DEMO_KEY
```

The full category list is fetched and filtered client-side to the five tracked ids (`solana-ecosystem`, `solana-meme-coins`, `ai-agents`, `depin`, `real-world-assets-rwa`). From each category we use:

- `market_cap` → sector size + cap-weighted breadth math
- `market_cap_change_24h` → momentum ranking, chart bars, leading-sector call
- `volume_24h` → turnover, volume-share donut, area series
- `top_3_coins` → avatar stack on each sector card

A defensive fuzzy-name fallback re-matches a category if CoinGecko ever renames an id.

> **Note on `solana-ecosystem`:** CoinGecko currently returns `null` market-cap/volume stats for this legacy category. When that happens, the app derives the sector aggregate from the live top-20 Solana token payload (summed market cap & volume, cap-weighted 24h change) and labels the card "Derived from top-20 Solana tokens" — so the sector never renders as $0.

### Endpoint 2 — Top Solana tokens (`GET /coins/markets`)

```http
GET https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=20&sparkline=true&price_change_percentage=24h
x-cg-demo-api-key: YOUR_DEMO_KEY
```

Powers the leaderboard table: `current_price`, `price_change_percentage_24h`, `total_volume`, `market_cap`, `market_cap_rank`, coin `image`, and the 7-day `sparkline_in_7d.price` series rendered as inline SVG sparklines.

### Attribution

CoinGecko attribution appears in the footer ("Data provided by CoinGecko" linking to <https://www.coingecko.com/en/api>), in chart footnotes, and inside every copied X thread. Each token row also deep-links to its CoinGecko coin page.

---

## How Solana is used

Solana is the ecosystem lens of the entire product:

1. **Ecosystem scoping** — the token leaderboard is scoped with `category=solana-ecosystem`, and four of the five tracked categories (`solana-meme-coins` plus the cross-chain narrative categories where Solana dominates flow — AI agents, DePIN, RWA) frame the rotation story around the Solana long tail championed by Superteam.
2. **Wallet integration (Phantom / Solflare)** — the navbar detects an injected Solana provider in priority order: `window.phantom.solana` (Phantom) → `window.solflare` (Solflare) → any `window.solana` wallet (Backpack, Glow, etc.). Connecting calls `provider.connect({ onlyIfTrusted: false })` and reads the wallet's `publicKey` — the extension handles signing prompts natively; no seed phrases ever touch the app.
3. **Session restore** — on load, a silent `connect({ onlyIfTrusted: true })` restores a previously trusted connection, and `accountChanged` events keep the UI in sync (including disconnects).
4. **Wallet-scoped watchlist** — starred sectors are stored in `localStorage` under `sector-pulse:watchlist:<wallet-address>` (or `:guest` before connecting), so each wallet keeps its own rotation watchlist on that device.

No transactions are sent in this MVP — the wallet is used for identity + personalization, which is exactly the "long tail" utility pattern: connect once, your sectors follow you.

---

## Insight Engine

`src/lib/insights.js` is a pure function over the fetched data:

1. **Ranks** sectors by 24h market-cap change (momentum) and by 24h volume (turnover).
2. **Measures breadth** — how many tracked sectors are advancing, plus the cap-weighted sector move.
3. **Writes the brief** — headline ("Meme Coins is leading Solana liquidity rotation today"), cause paragraphs (turnover share of the leader, anchor-vs-flow divergence, laggard, top ecosystem token by volume), and per-sector sentiment chips (risk-on / constructive / flat / risk-off).
4. **Exports to X** — `buildXThread()` formats the same numbers into a numbered, ready-to-post thread: rotation call → sector leaderboard → highest-turnover callout → takeaway → CoinGecko credit + hashtags.

Because it derives everything from the live payload, the brief is always consistent with the charts — including when serving cached or snapshot data (labelled in the UI).

---

## Rate-limit strategy & caching

The CoinGecko Free Demo plan allows **30 calls/minute**. This app is deliberately frugal:

- **2 calls per cold load** (categories + markets) — then both responses are cached in `localStorage` for **2 minutes** (`sector-pulse:cache:*:v1` with timestamps). In production the Vercel proxy adds a further 60s edge cache (`s-maxage=60`), so repeat visitors often cost **zero** upstream calls.
- Refreshes inside the TTL make **zero** network requests (the navbar shows a "Cached · 2m" badge with the last-updated time).
- The manual **Refresh** button bypasses the TTL; a gentle 60s auto-refresh revalidates only after expiry.
- **Graceful degradation ladder:** fresh cache → live network → stale cache (with a notice banner) → bundled offline snapshot (clearly labelled). HTTP 429s surface a friendly rate-limit message instead of a broken page.

Typical usage is ~1 call/minute worst-case — roughly **3% of the Demo budget**.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | React 19 + Vite 6 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`), dark-mode-first design system |
| Charts | Recharts 2 (ComposedChart dual-axis Bar+Area, PieChart donut) |
| Icons | Lucide (`lucide-react`) |
| Data | CoinGecko Free Demo API via Vercel-proxied `/api/coingecko` in production (server-side `COINGECKO_API_KEY`); direct `VITE_COINGECKO_API_KEY` calls only under local `vite dev` |
| Wallet | Injected Solana provider detection (Phantom / Solflare / any `window.solana`) |
| Persistence | `localStorage` (2-min API cache + wallet-scoped watchlist) |

---

## Project structure

```
solana-narrative-sector-pulse/
├── api/
│   └── coingecko.js              # Vercel Serverless Function: GET /api/coingecko?path=… proxy (server-only COINGECKO_API_KEY → x-cg-demo-api-key header)
├── .env.example                  # Template: COINGECKO_API_KEY (Vercel, server-only) + VITE_COINGECKO_API_KEY (local dev only)
├── .env.local                    # Real keys (gitignored — never commit; production key lives in Vercel env settings)
├── .gitignore                    # Excludes .env.local & build noise
├── index.html
├── package.json
├── vite.config.js                # React + Tailwind v4 plugins
├── public/
│   └── favicon.svg               # Solana-gradient pulse mark
└── src/
    ├── main.jsx
    ├── App.jsx                   # State orchestration: data load, wallet, watchlist
    ├── index.css                 # Tailwind v4 theme, Solana gradient utilities
    ├── lib/
    │   ├── coingecko.js          # API client (proxy in prod / direct in dev), 2-min cache, fallback snapshot
    │   ├── insights.js           # Insight Engine + X-thread formatter
    │   ├── wallet.js             # Solana provider detection/connect helpers
    │   └── format.js             # USD / % / address formatting helpers
    └── components/
        ├── Navbar.jsx            # Brand, live badge, refresh, wallet button
        ├── InsightCard.jsx       # AI Market Narrative Brief + Copy X Thread
        ├── SectorCard.jsx        # Per-sector card with star/watchlist
        ├── SectorChart.jsx       # Dual-axis chart + volume-share donut
        ├── TokenTable.jsx        # Top-20 Solana tokens leaderboard
        └── Sparkline.jsx         # Inline SVG 7d sparkline
```

---

## Security

- **Production key location:** the CoinGecko Demo key exists only as the server-only `COINGECKO_API_KEY` environment variable (Vercel → Environment Variables). `api/coingecko.js` reads `process.env.COINGECKO_API_KEY` and attaches it as the `x-cg-demo-api-key` header when forwarding to CoinGecko — the browser only ever sees `/api/coingecko` responses.
- **Never in the client bundle:** production builds call the proxy and contain no key material (the `VITE_COINGECKO_API_KEY` direct-call branch is `import.meta.env.DEV`-gated and eliminated from production builds). Verify by searching the deployed JS assets for your key — it must be absent. Correspondingly, **never set a `VITE_`-prefixed key in Vercel production**, since Vite inlines those into public assets.
- **Local secrets:** `.env.local` (both key variants for local dev) is **gitignored** (`.env.local`, `.env.*.local`, …) and never committed; `.env.example` contains placeholder values only.
- **Proxy hardening:** GET-only, pinned upstream origin (`https://api.coingecko.com`), endpoint allowlist (`/coins/categories`, `/coins/markets`) — the function cannot be abused as an open proxy, and short edge caching limits upstream exposure.
- Wallet interaction uses the extension's injected provider API only; the app never sees private keys or seed phrases.
- All external token/coin links use `rel="noreferrer"` and open in new tabs.

---

## Roadmap

- [ ] Per-sector historical rotation timeline (7d/30d momentum lines)
- [ ] Wallet-based watchlist alerts (sector breaks ±5% while starred)
- [ ] Shareable watchlist links (`?watch=…&wallet=…`)
- [x] Server-side Vercel proxy (`api/coingecko.js`) keeping the Demo key out of the client bundle, with edge caching
- [ ] Multi-chain expansion (same engine, other ecosystems)

---

## License & attribution

Built for the **CoinGecko × Superteam Long Tail Hackathon**.

Market data is provided by **CoinGecko** — see <https://www.coingecko.com/en/api>. This dashboard is for informational purposes only and is not financial advice.

Project code: MIT (add your license file before publishing).
