import { useEffect, useState } from 'react';
import { shortDate } from './study.js';

export function PriceChart({ study, small }) {
  const [node, ref] = useState(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!node) return;
    const o = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    o.observe(node);
    return () => o.disconnect();
  }, [node]);
  const c = study.candles || [];
  if (!c.length) return null;
  const h = small ? 170 : 340, pad = { l: 6, r: small ? 6 : 56, t: small ? 8 : 26, b: small ? 8 : 26 };
  const levels = small ? [] : study.levels || [];
  const prices = c.flatMap(k => [k[2], k[3]]).concat(levels);
  const min = Math.min(...prices), max = Math.max(...prices), m = (max - min) * 0.06 || 1;
  const y = v => h - pad.b - ((v - min + m) / (max - min + 2 * m)) * (h - pad.t - pad.b);
  const step = (w - pad.l - pad.r) / c.length, x = i => pad.l + step * (i + 0.5);
  const trigger = !small && study.trigger_date ? c.findIndex(k => k[0] >= study.trigger_date) : -1;
  return (
    <div ref={ref} className="chartbox">
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label={`Daily price chart of ${study.symbol} up to ${shortDate(study.data_until)}`}>
          {!small && [0, 1, 2, 3, 4].map(i => { const v = min + ((max - min) * i) / 4; return <g key={i}><line className="grid" x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} /><text x={w - pad.r + 6} y={y(v) + 4}>{Math.round(v).toLocaleString('en-IN')}</text></g>; })}
          {c.map((k, i) => {
            const cls = k[4] >= k[1] ? 'gain' : 'loss', bw = Math.max(1.5, step * 0.62);
            return <g key={k[0]} className={cls}>{!small && <title>{`${k[0]}  O ${k[1]}  H ${k[2]}  L ${k[3]}  C ${k[4]}`}</title>}<line x1={x(i)} x2={x(i)} y1={y(k[2])} y2={y(k[3])} /><rect x={x(i) - bw / 2} width={bw} y={y(Math.max(k[1], k[4]))} height={Math.max(1, Math.abs(y(k[1]) - y(k[4])))} /></g>;
          })}
          {levels.map(v => <g key={v}><line className="level" x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} /><text className="leveltext" x={pad.l + 4} y={y(v) - 5}>Level {v.toLocaleString('en-IN')}</text></g>)}
          {trigger >= 0 && <g className="mark"><path d={`M${x(trigger)},${y(c[trigger][2]) - 4}l-6,-11h12z`} /><text x={x(trigger)} y={y(c[trigger][2]) - 20} textAnchor="middle">Trigger</text></g>}
          {!small && <><text x={pad.l} y={h - 6}>{shortDate(c[0][0])}</text><text x={w - pad.r} y={h - 6} textAnchor="end">{shortDate(c.at(-1)[0])}</text></>}
        </svg>
      )}
    </div>
  );
}
