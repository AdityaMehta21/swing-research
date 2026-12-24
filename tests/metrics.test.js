import test from 'node:test';
import assert from 'node:assert/strict';
import { summarise, realized, unrealized, filterTrades, parseCandles } from '../src/metrics.js';
const t = (id, o) => ({ id, symbol: 'ABC', instrument: 'Equity', side: 'Long', entry_date: '2026-01-02', entry_price: 100, exit_date: '2026-01-10', exit_price: 110, quantity: 10, charges: 0, ...o });
const list = [
  t(1, {}),
  t(2, { side: 'Short', exit_price: 105, exit_date: '2026-01-20', charges: 10 }),
  t(3, { exit_price: 130, exit_date: '2026-03-05' }),
  t(4, { exit_price: null, exit_date: null, mark_price: 150, symbol: 'XYZ' })
];
test('long, short and charges', () => { assert.equal(realized(list[0]), 100); assert.equal(realized(list[1]), -60); assert.equal(unrealized(list[3]), 500); });
test('open positions stay out of realized figures', () => {
  const s = summarise(list, 1000);
  assert.equal(s.totalPnl, 340); assert.equal(s.unrealized, 500); assert.equal(s.closedCount, 3); assert.equal(s.openCount, 1);
  assert.equal(Math.round(s.winRate), 67); assert.equal(s.avgWin, 200); assert.equal(s.avgLoss, -60); assert.equal(s.best.pnl, 300); assert.equal(s.drawdown, 60);
  assert.deepEqual(s.curve.map(p => p.total), [100, 40, 340]);
});
test('months include gaps and compound the base', () => {
  const m = summarise(list, 1000).months;
  assert.deepEqual(m.map(x => [x.month, x.pnl]), [['2026-01', 40], ['2026-02', 0], ['2026-03', 300]]);
  assert.equal(m[0].ret, 4); assert.equal(m[2].ret.toFixed(2), (300 / 1040 * 100).toFixed(2));
  assert.equal(summarise(list, 0).months[0].ret, null);
});
test('empty journal', () => { const s = summarise([]); assert.equal(s.winRate, null); assert.equal(s.best, null); assert.deepEqual(s.months, []); });
test('filters', () => {
  assert.equal(filterTrades(list, { stock: 'xy' }).length, 1);
  assert.equal(filterTrades(list, { type: 'Equity Short' }).length, 1);
  assert.equal(filterTrades(list, { from: '2026-03-01', to: '2026-03-31' }).length, 1);
  assert.equal(filterTrades(list, { status: 'Open' }).length, 1);
});
test('candle parsing rejects impossible rows', () => {
  assert.equal(parseCandles('date,o,h,l,c\n2026-01-05,10,12,9,11').length, 1);
  assert.throws(() => parseCandles('2026-01-05,10,9,8,11'));
});
