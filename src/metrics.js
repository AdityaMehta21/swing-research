// Pure calculations. Realized figures use closed trades only; open positions never enter them.
export const isOpen = t => t.exit_price === null || t.exit_price === undefined || t.exit_price === '';
const dir = t => (t.side === 'Short' ? -1 : 1);
const money = n => Math.round(n * 100) / 100;

export const realized = t => (isOpen(t) ? null : money((t.exit_price - t.entry_price) * t.quantity * dir(t) - (t.charges || 0)));
export const unrealized = t =>
  isOpen(t) && t.mark_price ? money((t.mark_price - t.entry_price) * t.quantity * dir(t) - (t.charges || 0)) : null;

export function summarise(trades, capital = 0) {
  const closed = trades.filter(t => !isOpen(t))
    .map(t => ({ ...t, pnl: realized(t) }))
    .sort((a, b) => a.exit_date.localeCompare(b.exit_date) || String(a.id).localeCompare(String(b.id)));
  const wins = closed.filter(t => t.pnl > 0), losses = closed.filter(t => t.pnl < 0);
  const sum = a => money(a.reduce((s, t) => s + t.pnl, 0));
  const avg = a => (a.length ? money(sum(a) / a.length) : null);

  let total = 0, peak = 0, drawdown = 0;
  const curve = closed.map(t => {
    total = money(total + t.pnl);
    peak = Math.max(peak, total);
    drawdown = Math.max(drawdown, money(peak - total));
    return { date: t.exit_date, symbol: t.symbol, pnl: t.pnl, total };
  });

  const byMonth = new Map();
  for (const t of closed) byMonth.set(t.exit_date.slice(0, 7), money((byMonth.get(t.exit_date.slice(0, 7)) || 0) + t.pnl));
  let before = 0;
  const months = [];
  if (byMonth.size) {
    let [y, m] = [...byMonth.keys()][0].split('-').map(Number);
    const last = [...byMonth.keys()].at(-1);
    for (;;) {
      const key = `${y}-${String(m).padStart(2, '0')}`;
      const pnl = byMonth.get(key) || 0;
      const base = capital + before;
      months.push({ month: key, pnl, ret: capital > 0 && base > 0 ? (pnl / base) * 100 : null });
      before = money(before + pnl);
      if (key === last) break;
      if (++m > 12) { m = 1; y++; }
    }
  }

  const open = trades.filter(isOpen);
  const marked = open.filter(t => unrealized(t) !== null);
  return {
    totalPnl: sum(closed), closedCount: closed.length, openCount: open.length, totalCount: trades.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : null,
    avgPnl: avg(closed), avgWin: avg(wins), avgLoss: avg(losses),
    best: closed.length ? closed.reduce((a, b) => (b.pnl > a.pnl ? b : a)) : null,
    worst: closed.length ? closed.reduce((a, b) => (b.pnl < a.pnl ? b : a)) : null,
    drawdown, curve, months,
    unrealized: marked.length ? money(marked.reduce((s, t) => s + unrealized(t), 0)) : null,
    unmarked: open.length - marked.length
  };
}

export function filterTrades(trades, f) {
  const q = (f.stock || '').trim().toLowerCase();
  // the date range applies to the exit date of closed trades and the entry date of open ones
  return trades.filter(t => {
    const d = isOpen(t) ? t.entry_date : t.exit_date;
    return (!q || t.symbol.toLowerCase().includes(q)) && (!f.type || `${t.instrument} ${t.side}` === f.type) &&
      (!f.from || d >= f.from) && (!f.to || d <= f.to) && (!f.status || (f.status === 'Open') === isOpen(t));
  });
}

export function parseCandles(text) {
  const rows = text.trim().split(/\r?\n/).filter(Boolean);
  const out = [];
  for (const [i, line] of rows.entries()) {
    const p = line.split(',').map(s => s.trim());
    if (i === 0 && /date/i.test(p[0])) continue;
    const nums = p.slice(1, 5).map(Number);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p[0]) || nums.length < 4 || nums.some(n => !(n > 0)) || nums[1] < Math.max(...nums) || nums[2] > Math.min(...nums))
      throw new Error(`Candle line ${i + 1} is not valid. Use: 2026-01-05,open,high,low,close`);
    out.push([p[0], ...nums]);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}
