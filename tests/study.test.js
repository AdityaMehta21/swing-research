import test from 'node:test';
import assert from 'node:assert/strict';
import { oldEnough, filterStudies, parseCandles } from '../src/study.js';
const now = new Date('2026-12-24T12:00:00+05:30');
test('30-day lag', () => {
  assert.equal(oldEnough({ data_until: '2026-11-23' }, now), true);
  assert.equal(oldEnough({ data_until: '2026-11-24' }, now), false);
  assert.equal(oldEnough({ data_until: '2026-10-01', candles: [['2026-12-20', 1, 1, 1, 1]] }, now), false);
  assert.equal(oldEnough({}, now), false);
});
test('filters', () => {
  const l = [{ symbol: 'ABC', pattern: 'Breakout', data_until: '2026-01-01' }, { symbol: 'XYZ', pattern: 'Pullback', data_until: '2026-02-01' }];
  assert.equal(filterStudies(l, { stock: 'ab' }).length, 1);
  assert.equal(filterStudies(l, { pattern: 'Pullback' })[0].symbol, 'XYZ');
  assert.equal(filterStudies(l, {})[0].symbol, 'XYZ');
});
test('candles', () => { assert.throws(() => parseCandles('2026-01-05,10,9,8,11')); assert.equal(parseCandles('2026-01-05,10,12,9,11').length, 1); });
