export const inr = (n, exact) => (n === null || n === undefined ? 'n/a' :
  `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: exact ? 2 : 0 })}`);
export const signed = n => (n > 0 ? '+' : '') + inr(n, true);
export const tone = n => (n > 0 ? 'up' : n < 0 ? 'down' : '');
export const shortDate = d => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }) : '–');
export const monthName = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
