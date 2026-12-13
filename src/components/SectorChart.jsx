import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { formatPct, formatUSD } from '../lib/format.js';

const MODES = [
  { id: 'both', label: 'Both' },
  { id: 'bar', label: '24h % Change' },
  { id: 'area', label: 'Volume' },
];

const SECTOR_COLORS = ['#9945FF', '#14F195', '#38BDF8', '#FACC15', '#FB7185'];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="w-56 rounded-xl border border-white/10 bg-slate-900/95 p-3 shadow-2xl">
      <p className="text-sm font-bold text-white">{row.fullName}</p>
      <div className="mt-2 space-y-1 text-xs">
        <p className="flex justify-between">
          <span className="text-slate-400">24h mcap change</span>
          <span className={`font-mono font-bold ${row.change24h >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
            {formatPct(row.change24h)}
          </span>
        </p>
        <p className="flex justify-between">
          <span className="text-slate-400">24h volume</span>
          <span className="font-mono font-bold text-violet-200">{formatUSD(row.volume)}</span>
        </p>
        <p className="flex justify-between">
          <span className="text-slate-400">Market cap</span>
          <span className="font-mono font-bold text-slate-100">{formatUSD(row.marketCap)}</span>
        </p>
      </div>
    </div>
  );
}

export default function SectorChart({ sectors }) {
  const [mode, setMode] = useState('both');

  const data = useMemo(
    () =>
      sectors.map((s) => ({
        id: s.id,
        name: s.name,
        fullName: s.fullName ?? s.name,
        change24h: s.marketCapChange24h,
        volume: s.volume24h,
        marketCap: s.marketCap,
      })),
    [sectors],
  );

  const showBar = mode === 'both' || mode === 'bar';
  const showArea = mode === 'both' || mode === 'area';

  return (
    <section className="glass-card animate-fade-up p-5 sm:p-7" aria-label="Sector comparison chart">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <BarChart3 className="h-5 w-5 text-violet-300" />
            Sector Momentum vs. Liquidity
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            24h market-cap change (%) against 24h trading volume across Solana sectors.
          </p>
        </div>
        <div className="flex rounded-full border border-white/10 bg-slate-900/70 p-1" role="tablist" aria-label="Chart mode">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                mode === m.id ? 'bg-solana-gradient text-white shadow' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 h-[340px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
            <defs>
              <linearGradient id="volumeFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9945FF" stopOpacity={0.55} />
                <stop offset="100%" stopColor="#14F195" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: '#CBD5E1', fontSize: 12, fontWeight: 600 }}
              axisLine={{ stroke: 'rgba(148,163,184,0.25)' }}
              tickLine={false}
              interval={0}
            />
            <YAxis
              yAxisId="change"
              orientation="left"
              tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={48}
              hide={!showBar}
              domain={['auto', 'auto']}
            />
            <YAxis
              yAxisId="volume"
              orientation="right"
              tickFormatter={(v) => formatUSD(v)}
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={64}
              hide={!showArea}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
            <Legend
              formatter={(value) => <span className="text-xs font-semibold text-slate-300">{value}</span>}
              iconType="circle"
            />
            {showArea && (
              <Area
                yAxisId="volume"
                type="monotone"
                dataKey="volume"
                name="24h Trading Volume"
                stroke="#A78BFA"
                strokeWidth={2.5}
                fill="url(#volumeFill)"
                dot={{ r: 3.5, fill: '#9945FF', stroke: '#fff', strokeWidth: 1 }}
                activeDot={{ r: 5 }}
              />
            )}
            {showBar && (
              <Bar yAxisId="change" dataKey="change24h" name="24h MCap Change %" radius={[6, 6, 0, 0]} maxBarSize={52}>
                {data.map((entry) => (
                  <Cell key={entry.id} fill={entry.change24h >= 0 ? '#14F195' : '#FB7185'} fillOpacity={0.9} />
                ))}
              </Bar>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
        Left axis: 24h market-cap change (%). Right axis: 24h trading volume (USD). Green bars = sector expanding, rose = contracting.
        Data provided by CoinGecko.
      </p>
    </section>
  );
}

export function VolumeShareDonut({ sectors }) {
  const data = useMemo(
    () =>
      sectors
        .map((s, i) => ({
          id: s.id,
          name: s.name,
          value: s.volume24h,
          color: SECTOR_COLORS[i % SECTOR_COLORS.length],
        }))
        .filter((d) => d.value > 0),
    [sectors],
  );

  if (!data.length) return null;

  return (
    <section className="glass-card animate-fade-up flex flex-col p-5 sm:p-6" aria-label="Volume share by sector">
      <h3 className="text-base font-extrabold text-white">24h Volume Share</h3>
      <p className="mt-1 text-xs text-slate-400">Where today&apos;s Solana-category order flow is concentrating.</p>
      <div className="mx-auto mt-2 h-[210px] w-full max-w-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip
              formatter={(value, name) => [formatUSD(value), name]}
              contentStyle={{
                backgroundColor: '#0F172A',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 12,
                fontSize: 12,
              }}
            />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="58%"
              outerRadius="88%"
              paddingAngle={3}
              stroke="#020617"
              strokeWidth={2}
            >
              {data.map((entry) => (
                <Cell key={entry.id} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 space-y-1.5">
        {data.map((d) => {
          const total = data.reduce((sum, x) => sum + x.value, 0);
          const share = total > 0 ? (d.value / total) * 100 : 0;
          return (
            <li key={d.id} className="flex items-center gap-2 text-xs">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: d.color }} />
              <span className="font-semibold text-slate-200">{d.name}</span>
              <span className="ml-auto font-mono text-slate-400">{share.toFixed(1)}%</span>
              <span className="font-mono text-slate-300">{formatUSD(d.value)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
