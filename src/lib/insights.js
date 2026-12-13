import { formatUSD, formatPct } from './format.js';

/**
 * Insight Engine — turns raw sector numbers into a narrative brief.
 * Pure function of the fetched data so it works identically for
 * live, cached, and fallback data.
 */

function pct(value) {
  return formatPct(value);
}

function usd(value) {
  return formatUSD(value);
}

function sentimentFor(change24h) {
  if (change24h >= 5) return 'risk-on';
  if (change24h >= 1) return 'constructive';
  if (change24h > -1) return 'flat / rotating out';
  return 'risk-off';
}

export function analyzeSectors(sectors, tokens = []) {
  const sortedByChange = [...sectors].sort((a, b) => b.marketCapChange24h - a.marketCapChange24h);
  const sortedByVolume = [...sectors].sort((a, b) => b.volume24h - a.volume24h);
  const sortedByMcap = [...sectors].sort((a, b) => b.marketCap - a.marketCap);

  const leading = sortedByChange[0] ?? null;
  const laggard = sortedByChange[sortedByChange.length - 1] ?? null;
  const volumeLeader = sortedByVolume[0] ?? null;
  const largest = sortedByMcap[0] ?? null;

  const totalMcap = sectors.reduce((sum, s) => sum + s.marketCap, 0);
  const totalVolume = sectors.reduce((sum, s) => sum + s.volume24h, 0);
  const weightedChange = totalMcap > 0
    ? sectors.reduce((sum, s) => sum + s.marketCapChange24h * s.marketCap, 0) / totalMcap
    : 0;

  const advancers = sectors.filter((s) => s.marketCapChange24h > 0).length;
  const breadth = `${advancers}/${sectors.length} tracked sectors advancing`;

  const volumeShare = (sector) =>
    totalVolume > 0 ? (sector.volume24h / totalVolume) * 100 : 0;

  const headline = leading
    ? `${leading.fullName ?? leading.name} is leading Solana liquidity rotation today`
    : 'Solana sector pulse unavailable';

  const paragraphs = [];
  if (leading && volumeLeader) {
    paragraphs.push(
      `Liquidity is rotating into ${leading.fullName ?? leading.name} (+${leading.marketCapChange24h.toFixed(2)}% market cap in 24h, ${usd(leading.volume24h)} traded — ${volumeShare(leading).toFixed(1)}% of tracked Solana-category volume). ` +
      `Momentum breadth is ${advancers ? 'broadening' : 'narrowing'}: ${breadth}, with a cap-weighted sector move of ${pct(weightedChange)}.`
    );
  }
  if (largest && volumeLeader && largest.id !== volumeLeader.id) {
    paragraphs.push(
      `${largest.fullName ?? largest.name} remains the anchor sector at ${usd(largest.marketCap)} market cap, but the heaviest order flow today is in ${volumeLeader.fullName ?? volumeLeader.name} (${usd(volumeLeader.volume24h)}, ${pct(volumeLeader.marketCapChange24h)} / 24h) — a sign that traders are expressing the day's narrative through high-beta Solana names rather than the broad ecosystem basket.`
    );
  } else if (laggard && laggard.marketCapChange24h < 0) {
    paragraphs.push(
      `The soft spot is ${laggard.fullName ?? laggard.name} (${pct(laggard.marketCapChange24h)} / 24h on ${usd(laggard.volume24h)} volume), which is lagging the rotation while capital concentrates in the leading narrative.`
    );
  }

  const topToken = tokens[0] ?? null;
  if (topToken) {
    paragraphs.push(
      `Within the Solana ecosystem basket, ${topToken.name} (${topToken.symbol}) is the top volume name right now at ${formatUSD(topToken.currentPrice, { compact: false })} (${pct(topToken.priceChange24hPct)} / 24h, ${usd(topToken.totalVolume)} traded), setting the tone for risk appetite across the chain.`
    );
  }

  const signals = sectors.map((s) => ({
    id: s.id,
    name: s.name,
    sentiment: sentimentFor(s.marketCapChange24h),
    change24h: s.marketCapChange24h,
    volumeSharePct: volumeShare(s),
    isLeading: leading?.id === s.id,
    isVolumeLeader: volumeLeader?.id === s.id,
  }));

  return {
    headline,
    paragraphs,
    signals,
    leading,
    laggard,
    volumeLeader,
    largest,
    totalMcap,
    totalVolume,
    weightedChange,
    breadth,
    advancers,
  };
}

/** Format a ready-to-post X (Twitter) thread from the live sector stats. */
export function buildXThread(analysis, sectors, date = new Date()) {
  const dateStr = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  const ranked = [...sectors].sort((a, b) => b.marketCapChange24h - a.marketCapChange24h);
  const fmtLine = (s, i) =>
    `${i + 1}. ${s.fullName ?? s.name} — ${pct(s.marketCapChange24h)} mcap / 24h | ${usd(s.volume24h)} vol | ${usd(s.marketCap)} mcap`;

  const lines = [
    `SOLANA SECTOR PULSE — Daily Brief (${dateStr})`,
    ``,
    `1/ Rotation call: ${analysis.headline}.`,
    `Cap-weighted move across tracked Solana sectors: ${pct(analysis.weightedChange)} | Breadth: ${analysis.breadth} | Combined volume: ${usd(analysis.totalVolume)}`,
    ``,
    `2/ Sector leaderboard (24h market-cap change):`,
    ...ranked.map(fmtLine),
    ``,
  ];

  if (analysis.volumeLeader) {
    lines.push(
      `3/ Highest turnover: ${analysis.volumeLeader.fullName ?? analysis.volumeLeader.name} at ${usd(analysis.volumeLeader.volume24h)} — order flow is concentrated where the narrative is.`
    );
    lines.push(``);
  }

  lines.push(
    `4/ Takeaway: capital rotates to the strongest narrative first, then broadens out. Star the leading sector, watch breadth, and size into confirmation — not hope.`,
    ``,
    `Track the pulse live: Solana Narrative & Sector Pulse (CoinGecko x Superteam Long Tail Hackathon).`,
    `Data provided by CoinGecko. Not financial advice. #Solana #Crypto`,
  );

  return lines.join('\n');
}
