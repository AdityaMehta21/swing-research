// Invented trades in invented companies. They exist only to show how the site works.
import { parseCandles } from './metrics.js';
const rows = [
  ['DEMOTECH','Equity','Long','2026-03-03',412,'2026-03-17',447,60],
  ['SAMPLEBANK','Equity','Long','2026-03-10',1185,'2026-03-16',1149,20],
  ['TESTPHARMA','Equity','Short','2026-03-24',890,'2026-04-02',848,30],
  ['DEMOINDEX CE','Call option','Long','2026-04-07',142,'2026-04-10',96,150],
  ['EXAMPLEAUTO','Equity','Long','2026-04-13',655,'2026-05-04',718,40],
  ['SAMPLEMETAL','Equity','Long','2026-05-06',238,'2026-05-13',229,120],
  ['DEMOINDEX PE','Put option','Long','2026-05-19',118,'2026-05-22',171,150],
  ['TESTFMCG','Equity','Long','2026-06-02',1520,'2026-06-24',1498,15],
  ['DEMOTECH','Equity','Long','2026-06-09',468,'2026-06-30',511,55],
  ['SAMPLEBANK','Equity','Short','2026-07-07',1210,'2026-07-14',1242,20],
  ['EXAMPLEPOWER','Equity','Long','2026-07-15',301,'2026-08-06',338,90],
  ['DEMOINDEX CE','Call option','Long','2026-08-11',133,'2026-08-14',181,150],
  ['TESTPHARMA','Equity','Long','2026-08-25',905,'2026-09-04',871,30],
  ['EXAMPLEAUTO','Equity','Long','2026-09-08',742,'2026-09-29',801,35],
  ['SAMPLEMETAL','Equity','Short','2026-10-06',252,'2026-10-19',236,110],
  ['EXAMPLEPOWER','Equity','Long','2026-11-03',352,null,null,70]
];
function candles(entryDate, entry, exitDate, exit) {
  const start = new Date(entryDate + 'T00:00:00Z'); start.setUTCDate(start.getUTCDate() - 21);
  const days = [];
  for (const d = start; days.length < 60; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() % 6) days.push(d.toISOString().slice(0, 10));
    if (exitDate && days.at(-1) >= exitDate && days.length > days.findIndex(x => x >= exitDate) + 5) break;
    if (!exitDate && days.length >= 34) break;
  }
  const a = days.findIndex(x => x >= entryDate), z = exitDate ? days.findIndex(x => x >= exitDate) : days.length - 1;
  const end = exit ?? entry * 1.04;
  let prev = entry * 0.97;
  return days.map((d, i) => {
    const base = i <= a ? entry * (0.97 + 0.03 * (i / (a || 1))) : entry + (end - entry) * Math.min(1, (i - a) / (z - a || 1));
    const close = i === a ? entry : i === z && exit ? exit : base + Math.sin(i * 1.7) * entry * 0.008;
    const k = [d, prev, Math.max(prev, close) + entry * 0.006, Math.min(prev, close) - entry * 0.006, close].map((v, j) => (j ? +v.toFixed(2) : v));
    prev = close;
    return k.join(',');
  }).join('\n');
}
export const demoTrades = rows.map(([symbol, instrument, side, entry_date, entry_price, exit_date, exit_price, quantity], i) => ({
  id: `demo-${i + 1}`, symbol, instrument, side, entry_date, entry_price, exit_date, exit_price, quantity,
  charges: 40, mark_price: exit_price === null ? 366 : null, published: true, screenshots: [],
  candles: parseCandles(candles(entry_date, entry_price, exit_date, exit_price)),
  reasoning: 'Demo text. A real entry explains the context (trend or range), the trigger that justified the entry, the price that would have proved the idea wrong, why the exit was taken and what to do differently.'
}));
