import { useEffect, useRef, useState } from 'react';
import { EquityCurve, Monthly, PriceChart } from './charts.jsx';
import { filterTrades, isOpen, realized, summarise, unrealized } from './metrics.js';
import { inr, monthName, shortDate, signed, tone } from './format.js';

export function DemoNote({ demo }) {
  return demo ? <p className="demo"><strong>Demo data.</strong> These companies, prices and results are invented. They are not my trades or my performance.</p> : null;
}

export function Dashboard({ trades, capital }) {
  const s = summarise(trades, capital);
  const stats = [
    ['Win rate', s.winRate === null ? 'n/a' : `${s.winRate.toFixed(0)}%`, `of ${s.closedCount} closed`],
    ['Total trades', s.totalCount, `${s.openCount} open`],
    ['Average per trade', inr(s.avgPnl, true), ''],
    ['Average win', inr(s.avgWin), 'winning trades'],
    ['Average loss', inr(s.avgLoss), 'losing trades'],
    ['Best trade', s.best ? signed(s.best.pnl) : 'n/a', s.best?.symbol],
    ['Worst trade', s.worst ? signed(s.worst.pnl) : 'n/a', s.worst?.symbol],
    ['Largest drawdown', inr(s.drawdown), 'from a peak in realized total']
  ];
  return (
    <>
      <div className="headline">
        <div><span>Realized P&amp;L</span><b className={tone(s.totalPnl)}>{signed(s.totalPnl)}</b><small>closed trades, after charges</small></div>
        <div className="openpnl"><span>Open positions, unrealized</span><b>{s.unrealized === null ? 'n/a' : signed(s.unrealized)}</b><small>{s.openCount} open, not counted anywhere else{s.unmarked ? `; ${s.unmarked} without a mark price` : ''}</small></div>
      </div>
      <dl className="stats">{stats.map(([k, v, sub]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>{sub && <small>{sub}</small>}</div>)}</dl>
      <div className="split">
        <div className="panel"><h3>Equity curve</h3><EquityCurve curve={s.curve} /></div>
        <div className="panel"><h3>Monthly returns</h3><Monthly months={s.months} />
          {s.months.length > 0 && (
            <details><summary>Show as table</summary>
              <table><thead><tr><th>Month</th><th>P&amp;L</th><th>Return</th></tr></thead>
                <tbody>{[...s.months].reverse().map(m => <tr key={m.month}><td>{monthName(m.month)}</td><td>{signed(m.pnl)}</td><td>{m.ret === null ? 'n/a' : `${m.ret.toFixed(2)}%`}</td></tr>)}</tbody></table>
              <p className="hint">Return = month’s realized P&amp;L ÷ (starting capital + earlier realized P&amp;L). Deposits and withdrawals are not tracked.</p>
            </details>
          )}
        </div>
      </div>
    </>
  );
}

const blank = { from: '', to: '', stock: '', type: '', status: '' };

export function History({ trades, onOpen, actions }) {
  const [f, setF] = useState(blank);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const types = [...new Set(trades.map(t => `${t.instrument} ${t.side}`))].sort();
  const rows = filterTrades(trades, f).sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  return (
    <>
      <div className="filters">
        <label>From<input type="date" value={f.from} onChange={set('from')} /></label>
        <label>To<input type="date" value={f.to} onChange={set('to')} /></label>
        <label>Stock<input type="search" value={f.stock} onChange={set('stock')} placeholder="Symbol" /></label>
        <label>Trade type<select value={f.type} onChange={set('type')}><option value="">All</option>{types.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Status<select value={f.status} onChange={set('status')}><option value="">All</option><option>Open</option><option>Closed</option></select></label>
        <button type="button" className="quiet" onClick={() => setF(blank)}>Clear filters</button>
      </div>
      <p className="hint" role="status">{rows.length} of {trades.length} trades. Dates filter on exit date, or entry date for open trades. Select a stock for its analysis.</p>
      <div className="scroll">
        <table className="trades">
          <thead><tr><th>Entry date</th><th>Stock</th><th>Type</th><th className="num">Entry</th><th className="num">Exit</th><th className="num">Qty</th><th className="num">P&amp;L</th><th>Status</th>{actions && <th>Manage</th>}</tr></thead>
          <tbody>
            {rows.map(t => {
              const open = isOpen(t), p = open ? unrealized(t) : realized(t);
              return (
                <tr key={t.id} onClick={() => onOpen(t)}>
                  <td>{shortDate(t.entry_date)}</td>
                  <td><button type="button" className="link" onClick={e => { e.stopPropagation(); onOpen(t); }}>{t.symbol}</button></td>
                  <td>{t.instrument} {t.side.toLowerCase()}</td>
                  <td className="num">{Number(t.entry_price).toLocaleString('en-IN')}</td>
                  <td className="num">{open ? '–' : Number(t.exit_price).toLocaleString('en-IN')}</td>
                  <td className="num">{t.quantity}</td>
                  <td className={`num ${open ? 'muted' : tone(p)}`}>{p === null ? 'n/a' : signed(p)}{open && p !== null && <small> unrealized</small>}</td>
                  <td><span className={open ? 'pill open' : 'pill'}>{open ? 'Open' : 'Closed'}</span></td>
                  {actions && <td onClick={e => e.stopPropagation()}>{actions(t)}</td>}
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan="9" className="empty">{trades.length ? 'No trades match these filters.' : 'No trades yet.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Detail({ trade, demo, getImages, onClose }) {
  const ref = useRef(null);
  const [images, setImages] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    ref.current.showModal();
    getImages(trade.screenshots || []).then(setImages).catch(e => setError(e.message));
  }, [trade]);
  const open = isOpen(trade), p = open ? unrealized(trade) : realized(trade);
  return (
    <dialog ref={ref} onClose={onClose} onClick={e => e.target === ref.current && ref.current.close()} aria-label={`${trade.symbol} trade analysis`}>
      <div className="sheet">
        <header><h3>{trade.symbol} <small>{trade.instrument} {trade.side.toLowerCase()}</small></h3><button type="button" className="quiet" onClick={() => ref.current.close()}>Close</button></header>
        <DemoNote demo={demo} />
        <dl className="facts">
          <div><dt>Entry</dt><dd>{shortDate(trade.entry_date)} at {trade.entry_price}</dd></div>
          <div><dt>Exit</dt><dd>{open ? 'Still open' : `${shortDate(trade.exit_date)} at ${trade.exit_price}`}</dd></div>
          <div><dt>{open ? 'Unrealized' : 'Realized'} P&amp;L</dt><dd className={open ? '' : tone(p)}>{p === null ? 'n/a' : signed(p)}</dd></div>
        </dl>
        <PriceChart trade={trade} />
        <h4>Technical reasoning</h4>
        <p className="prose">{trade.reasoning || 'Not written yet.'}</p>
        <h4>Screenshots</h4>
        {error && <p className="error">Screenshots could not be loaded: {error}</p>}
        {images.length ? <div className="shots">{images.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt={`${trade.symbol} chart screenshot ${i + 1}`} /></a>)}</div> : !error && <p className="empty">None added.</p>}
      </div>
    </dialog>
  );
}
