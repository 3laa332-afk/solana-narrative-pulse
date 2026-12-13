import { useMemo, useState } from 'react';
import { Bot, Check, Copy, Flame, Sparkles, TrendingDown, TrendingUp, Twitter } from 'lucide-react';
import { buildXThread } from '../lib/insights.js';
import { formatPct } from '../lib/format.js';

async function copyText(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

export default function InsightCard({ analysis, sectors }) {
  const [copied, setCopied] = useState(null);

  const xThread = useMemo(
    () => (analysis && sectors?.length ? buildXThread(analysis, sectors) : ''),
    [analysis, sectors],
  );

  if (!analysis || !sectors?.length) return null;

  const handleCopy = async (kind) => {
    try {
      await copyText(kind === 'thread' ? xThread : analysis.paragraphs.join('\n\n'));
      setCopied(kind);
      window.setTimeout(() => setCopied((current) => (current === kind ? null : current)), 2500);
    } catch {
      setCopied(null);
    }
  };

  return (
    <section className="glass-card animate-fade-up relative overflow-hidden p-5 sm:p-7" aria-label="AI Market Narrative Brief">
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-violet-300">
              <Bot className="h-4 w-4" /> Insight Engine · AI Market Narrative Brief
            </p>
            <h2 className="mt-2 text-xl font-extrabold leading-snug text-white sm:text-2xl">
              {analysis.headline}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleCopy('thread')}
              className="bg-solana-gradient flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white shadow-[0_0_20px_rgba(124,108,255,0.4)] transition hover:brightness-110"
            >
              {copied === 'thread' ? <Check className="h-4 w-4" /> : <Twitter className="h-4 w-4" />}
              {copied === 'thread' ? 'Copied!' : 'Copy Daily X Thread'}
            </button>
            <button
              type="button"
              onClick={() => handleCopy('brief')}
              className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/[0.1]"
            >
              {copied === 'brief' ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              {copied === 'brief' ? 'Copied!' : 'Copy Brief'}
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300 sm:text-[15px]">
          {analysis.paragraphs.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>

        {/* Signal chips */}
        <div className="mt-6 flex flex-wrap gap-2">
          {analysis.signals.map((signal) => (
            <span
              key={signal.id}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                signal.isLeading
                  ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                  : 'border-white/10 bg-white/[0.04] text-slate-300'
              }`}
            >
              {signal.isLeading && <Flame className="h-3.5 w-3.5 text-emerald-300" />}
              {signal.isVolumeLeader && !signal.isLeading && <Sparkles className="h-3.5 w-3.5 text-violet-300" />}
              {signal.change24h >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5 text-rose-300" />
              )}
              {signal.name}: {formatPct(signal.change24h)} ·{' '}
              <span className="text-slate-400">{signal.volumeSharePct.toFixed(1)}% of volume</span>
              <span className="uppercase tracking-wide text-slate-400">· {signal.sentiment}</span>
            </span>
          ))}
        </div>

        {copied === 'thread' && (
          <p className="mt-4 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200">
            X thread copied to clipboard — it is formatted and ready to paste into a new post.
          </p>
        )}
      </div>
    </section>
  );
}
