import { useEffect, useState } from 'react';
import { inr, shortDate, monthName } from './format.js';

// A callback ref, so charts that first render their empty message still get measured later.
function useWidth() {
  const [node, ref] = useState(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!node) return;
    const o = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    o.observe(node);
    return () => o.disconnect();
  }, [node]);
  return [ref, w];
}
const scale = (min, max, a, b) => v => a + ((v - min) / (max - min || 1)) * (b - a);
const ticks = (min, max) => {
  const raw = (max - min || 1) / 4, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(m => m * p).find(s => s >= raw);
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) out.push(v);
  return out;
};

export function EquityCurve({ curve }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState(null);
  const h = 260, pad = { l: 62, r: 12, t: 12, b: 26 };
  const pts = [{ date: null, total: 0 }, ...curve];
  const min = Math.min(...pts.map(p => p.total)), max = Math.max(...pts.map(p => p.total));
  const x = scale(0, pts.length - 1, pad.l, w - pad.r), y = scale(min, max || 1, h - pad.b, pad.t);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.total)}`).join('');
  const i = hover !== null && hover < pts.length ? hover : null;
  const move = e => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - r.left - pad.l) / (w - pad.l - pad.r)) * (pts.length - 1)))));
  };
  const key = e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setHover(Math.max(0, Math.min(pts.length - 1, (i ?? 0) + (e.key === 'ArrowRight' ? 1 : -1))));
    }
  };
  if (!curve.length) return <p className="empty">The equity curve appears after the first closed trade.</p>;
  return (
    <div ref={ref} className="chartbox">
      <p className="readout" aria-live="polite">
        {i === null || i === 0 ? 'Hover, tap or use arrow keys to inspect a trade.' : `${shortDate(pts[i].date)}, ${pts[i].symbol}: ${inr(pts[i].pnl, true)}. Total ${inr(pts[i].total, true)}`}
      </p>
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label="Cumulative realized profit and loss after each closed trade" tabIndex="0"
          onPointerMove={move} onPointerDown={move} onKeyDown={key} onPointerLeave={() => setHover(null)}>
          {ticks(min, max).map(t => (
            <g key={t}><line className={t === 0 ? 'axis' : 'grid'} x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} /><text x={pad.l - 8} y={y(t) + 4} textAnchor="end">{inr(t)}</text></g>
          ))}
          <path className="equity" d={line} />
          <text x={x(1)} y={h - 6}>{shortDate(curve[0].date)}</text>
          {curve.length > 1 && <text x={w - pad.r} y={h - 6} textAnchor="end">{shortDate(curve.at(-1).date)}</text>}
          {i !== null && <g><line className="cross" x1={x(i)} x2={x(i)} y1={pad.t} y2={h - pad.b} /><circle className="dot" cx={x(i)} cy={y(pts[i].total)} r="5" /></g>}
        </svg>
      )}
    </div>
  );
}

export function Monthly({ months }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState(null);
  if (!months.length) return <p className="empty">Monthly results appear after the first closed trade.</p>;
  const shown = months.slice(-12);
  const h = 200, pad = { l: 62, r: 8, t: 10, b: 24 };
  const min = Math.min(0, ...shown.map(m => m.pnl)), max = Math.max(0, ...shown.map(m => m.pnl));
  const y = scale(min, max || 1, h - pad.b, pad.t);
  const slot = (w - pad.l - pad.r) / shown.length, bw = Math.min(32, slot * 0.62);
  const m = hover !== null ? shown[hover] : null;
  return (
    <div ref={ref} className="chartbox">
      <p className="readout">{m ? `${monthName(m.month)}: ${inr(m.pnl, true)}${m.ret === null ? '' : `, ${m.ret.toFixed(1)}%`}` : 'Realized result by exit month.'}</p>
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label="Realized profit and loss by month; values are in the table below">
          {ticks(min, max).map(t => <g key={t}><line className={t === 0 ? 'axis' : 'grid'} x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} /><text x={pad.l - 8} y={y(t) + 4} textAnchor="end">{inr(t)}</text></g>)}
          {shown.map((d, i) => {
            const cx = pad.l + slot * (i + 0.5), top = y(Math.max(0, d.pnl)), height = Math.max(1, Math.abs(y(d.pnl) - y(0)));
            return (
              <g key={d.month} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <rect className="hit" x={cx - slot / 2} width={slot} y={pad.t} height={h - pad.t - pad.b} />
                <rect className={d.pnl < 0 ? 'loss' : 'gain'} x={cx - bw / 2} width={bw} y={top} height={height} rx="3" />
                {(shown.length <= 8 || i % 2 === 0) && <text x={cx} y={h - 6} textAnchor="middle">{monthName(d.month).slice(0, 3)}</text>}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

export function PriceChart({ trade }) {
  const [ref, w] = useWidth();
  const c = trade.candles || [];
  if (!c.length) return <p className="empty">No price data was added for this trade.</p>;
  const h = 300, pad = { l: 8, r: 58, t: 24, b: 40 };
  const prices = c.flatMap(k => [k[2], k[3]]).concat(trade.entry_price, trade.exit_price || trade.entry_price);
  const min = Math.min(...prices), max = Math.max(...prices), m = (max - min) * 0.08 || 1;
  const y = scale(min - m, max + m, h - pad.b, pad.t);
  const step = (w - pad.l - pad.r) / c.length, x = i => pad.l + step * (i + 0.5);
  const at = date => { const i = c.findIndex(k => k[0] >= date); return i < 0 ? null : i; };
  const mark = (date, price, label, up) => {
    const i = date ? at(date) : null;
    if (i === null) return null;
    const tip = y(price), d = up ? 1 : -1;
    return <g className="mark"><path d={`M${x(i)},${tip}l-7,${12 * d}h14z`} /><text x={x(i)} y={tip + d * 26 + 4} textAnchor="middle">{label}</text></g>;
  };
  return (
    <div ref={ref} className="chartbox">
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label={`Price chart of ${trade.symbol} with entry ${trade.entry_price}${trade.exit_price ? ` and exit ${trade.exit_price}` : ''}`}>
          {ticks(min, max).map(t => <g key={t}><line className="grid" x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} /><text x={w - pad.r + 6} y={y(t) + 4}>{t.toLocaleString('en-IN')}</text></g>)}
          {c.map((k, i) => {
            const cls = k[4] >= k[1] ? 'gain' : 'loss', bw = Math.max(1.5, step * 0.6);
            return <g key={k[0]} className={cls}><title>{`${k[0]}  O ${k[1]}  H ${k[2]}  L ${k[3]}  C ${k[4]}`}</title><line x1={x(i)} x2={x(i)} y1={y(k[2])} y2={y(k[3])} /><rect x={x(i) - bw / 2} width={bw} y={y(Math.max(k[1], k[4]))} height={Math.max(1, Math.abs(y(k[1]) - y(k[4])))} /></g>;
          })}
          {mark(trade.entry_date, trade.entry_price, 'Entry', trade.side !== 'Short')}
          {mark(trade.exit_date, trade.exit_price, 'Exit', trade.side === 'Short')}
          <text x={pad.l} y={h - 6}>{shortDate(c[0][0])}</text>
          <text x={w - pad.r} y={h - 6} textAnchor="end">{shortDate(c.at(-1)[0])}</text>
        </svg>
      )}
    </div>
  );
}
