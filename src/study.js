export const LAG_DAYS = 30;
export const lagCutoff = (now = new Date()) => new Date(now.getTime() - LAG_DAYS * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
// A study may be public only if every price in it is more than 30 days old.
export const oldEnough = (s, now) => !!s.data_until && s.data_until < lagCutoff(now) && (s.candles || []).every(k => k[0] <= s.data_until);
export const shortDate = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });

export function filterStudies(list, { stock = '', pattern = '' }) {
  const q = stock.trim().toLowerCase();
  return list.filter(s => (!q || s.symbol.toLowerCase().includes(q)) && (!pattern || s.pattern === pattern))
    .sort((a, b) => b.data_until.localeCompare(a.data_until));
}

export function parseCandles(text) {
  const out = [];
  for (const [i, line] of text.trim().split(/\r?\n/).filter(Boolean).entries()) {
    const p = line.split(',').map(x => x.trim());
    if (i === 0 && /date/i.test(p[0])) continue;
    const n = p.slice(1, 5).map(Number);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p[0]) || n.length < 4 || n.some(v => !(v > 0)) || n[1] < Math.max(...n) || n[2] > Math.min(...n))
      throw new Error(`Candle line ${i + 1} is not valid. Use: 2026-01-05,open,high,low,close`);
    out.push([p[0], ...n]);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}
