import { useEffect, useState } from 'react';
import { Dashboard, Detail, History } from './Trades.jsx';
import { emptySettings, isLive, store } from './store.js';
import { isOpen, parseCandles } from './metrics.js';

const today = () => new Date().toLocaleDateString('en-CA');
const blank = () => ({ symbol: '', instrument: 'Equity', side: 'Long', entry_date: today(), entry_price: '', exit_date: '', exit_price: '', quantity: '', charges: '0', mark_price: '', reasoning: '', screenshots: [], published: false, candleText: '' });
const toForm = t => ({ ...t, exit_date: t.exit_date || '', exit_price: t.exit_price ?? '', mark_price: t.mark_price ?? '', candleText: (t.candles || []).map(k => k.join(',')).join('\n') });

export function toTrade(f) {
  const num = v => (v === '' || v === null ? null : Number(v));
  const { candleText, ...rest } = f;
  const t = { ...rest, symbol: f.symbol.trim().toUpperCase(), entry_price: num(f.entry_price), exit_price: num(f.exit_price), exit_date: f.exit_date || null, quantity: num(f.quantity), charges: num(f.charges) || 0, mark_price: num(f.mark_price), candles: parseCandles(candleText) };
  if (!t.symbol) throw new Error('Enter the stock symbol.');
  if (!(t.entry_price > 0) || !(t.quantity > 0) || t.charges < 0) throw new Error('Entry price and quantity must be above zero, and charges cannot be negative.');
  if ((t.exit_price === null) !== (t.exit_date === null)) throw new Error('A closed trade needs both exit date and exit price. An open trade has neither.');
  if (t.exit_price !== null && !(t.exit_price >= 0)) throw new Error('Exit price cannot be negative.');
  if (t.exit_date && t.exit_date < t.entry_date) throw new Error('Exit date is before entry date.');
  if (!isOpen(t)) t.mark_price = null;
  return t;
}

function TradeForm({ initial, onSaved, onCancel }) {
  const [f, setF] = useState(initial);
  const [added, setAdded] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const field = (label, k, props) => <label>{label}<input value={f[k]} onChange={set(k)} {...props} /></label>;
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const uploaded = [];
    try {
      const t = toTrade(f);
      for (const file of added) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) throw new Error(`${file.name}: use a PNG, JPG or WebP under 2 MB.`);
        uploaded.push(await store().upload(file));
      }
      await store().saveTrade({ ...t, screenshots: [...t.screenshots, ...uploaded] });
      const dropped = (initial.screenshots || []).filter(p => !t.screenshots.includes(p));
      await store().removeImages?.(dropped).catch(console.error);
      onSaved();
    } catch (err) {
      await store().removeImages?.(uploaded).catch(console.error);
      setError(err.message); setBusy(false);
    }
  }
  return (
    <form className="panel tradeform" onSubmit={submit}>
      <h3>{f.id ? `Edit ${initial.symbol}` : 'Add a trade'}</h3>
      <div className="grid3">
        {field('Stock symbol', 'symbol', { required: true, maxLength: 30 })}
        <label>Instrument<select value={f.instrument} onChange={set('instrument')}><option>Equity</option><option>Call option</option><option>Put option</option><option>Futures</option></select></label>
        <label>Side<select value={f.side} onChange={set('side')}><option value="Long">Long (bought first)</option><option value="Short">Short (sold first)</option></select></label>
        {field('Entry date', 'entry_date', { type: 'date', required: true, max: today() })}
        {field('Entry price', 'entry_price', { type: 'number', step: 'any', min: 0, required: true })}
        {field('Quantity (units, not lots)', 'quantity', { type: 'number', step: 1, min: 1, required: true })}
        {field('Exit date (blank if open)', 'exit_date', { type: 'date', max: today() })}
        {field('Exit price (blank if open)', 'exit_price', { type: 'number', step: 'any', min: 0 })}
        {field('Total charges and taxes ₹', 'charges', { type: 'number', step: 'any', min: 0 })}
        {field('Latest price, open trades only', 'mark_price', { type: 'number', step: 'any', min: 0 })}
      </div>
      <label>Technical reasoning and review<textarea rows="6" maxLength="6000" value={f.reasoning} onChange={set('reasoning')} /></label>
      <label>Price data for the chart (optional). One day per line: date,open,high,low,close<textarea rows="4" value={f.candleText} onChange={set('candleText')} placeholder="2026-01-05,412,419,408,417" /></label>
      <label>Chart screenshots (PNG, JPG or WebP, up to 2 MB each)<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={e => setAdded([...e.target.files])} /></label>
      {f.screenshots.map((p, i) => <button type="button" key={p} className="quiet" onClick={() => setF({ ...f, screenshots: f.screenshots.filter(x => x !== p) })}>Remove screenshot {i + 1}</button>)}
      <label className="check"><input type="checkbox" checked={f.published} onChange={set('published')} />Publish this analysis. Visitors see it only when public performance is switched on.</label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save trade'}</button><button type="button" className="btn line" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function Settings({ value, onSaved }) {
  const [s, setS] = useState(value);
  const [msg, setMsg] = useState('');
  async function save(e) {
    e.preventDefault();
    try {
      await store().saveSettings({ starting_capital: Number(s.starting_capital) || 0, sebi_reg_number: s.sebi_reg_number.trim().toUpperCase(), performance_cleared: s.performance_cleared });
      setMsg('Settings saved.'); onSaved();
    } catch (err) { setMsg('Not saved: ' + err.message); }
  }
  return (
    <form className="panel" onSubmit={save}>
      <h3>Settings</h3>
      <label>Starting capital ₹, used for monthly return %<input type="number" min="0" step="any" value={s.starting_capital} onChange={e => setS({ ...s, starting_capital: e.target.value })} /></label>
      <label>SEBI Research Analyst number (leave blank until granted)<input value={s.sebi_reg_number} pattern="INH[0-9]{9}" placeholder="INH000000000" onChange={e => setS({ ...s, sebi_reg_number: e.target.value })} /></label>
      <label className="check"><input type="checkbox" checked={s.performance_cleared} onChange={e => setS({ ...s, performance_cleared: e.target.checked })} />I am registered, and the figures to be shown are cleared under SEBI’s past-performance rules (PaRRVA). Show my published trades publicly.</label>
      <div className="actions"><button className="btn">Save settings</button></div>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}

export default function Admin() {
  const [state, setState] = useState('checking');
  const [trades, setTrades] = useState([]);
  const [settings, setSettings] = useState(emptySettings);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [error, setError] = useState('');
  const load = async () => {
    try {
      if (!(await store().isAdmin())) return setState('out');
      const [t, s] = await Promise.all([store().trades(), store().settings()]);
      setTrades(t); setSettings(s); setState('in'); setError('');
    } catch (e) { setError(e.message); setState(x => (x === 'checking' ? 'out' : x)); }
  };
  useEffect(() => { load(); }, []);
  const run = async fn => { try { await fn(); await load(); } catch (e) { setError(e.message); } };
  async function signIn(e) {
    e.preventDefault();
    const d = new FormData(e.target);
    try { await store().signIn(d.get('email'), d.get('password')); await load(); if (!(await store().isAdmin())) setError('This account is not an admin.'); }
    catch (err) { setError(err.message); }
  }
  function backup() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ settings, trades }, null, 1)], { type: 'application/json' }));
    a.download = `backup-${today()}.json`; a.click(); URL.revokeObjectURL(a.href);
  }
  return (
    <main className="wrap admin">
      <div className="adminbar"><h1>Admin</h1><div className="actions">
        <a className="btn line" href="#home">View site</a>
        {state === 'in' && <button type="button" className="btn line" onClick={backup}>Download backup</button>}
        {state === 'in' && isLive() && <button type="button" className="btn line" onClick={() => run(async () => { await store().signOut(); setTrades([]); })}>Sign out</button>}
      </div></div>
      {!isLive() && <p className="demo"><strong>Practice mode.</strong> Changes are saved only in this browser and do not change the public site. Connect Supabase (see README) to keep real data.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {state === 'checking' && <p className="empty">Checking sign-in…</p>}
      {state === 'out' && <form className="panel login" onSubmit={signIn}><label>Email<input type="email" name="email" required autoComplete="username" /></label><label>Password<input type="password" name="password" required autoComplete="current-password" /></label><button className="btn">Sign in</button></form>}
      {state === 'in' && <>
        {editing ? <TradeForm initial={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
          : <div className="actions"><button type="button" className="btn" onClick={() => setEditing(blank())}>Add trade</button>
              {!isLive() && trades.some(t => String(t.id).startsWith('demo-')) && <button type="button" className="btn line" onClick={() => confirm('Remove all demo trades from this browser?') && run(() => store().clearDemo())}>Remove demo trades</button>}</div>}
        <h2>Your trades</h2>
        <History trades={trades} onOpen={setViewing} actions={t => <span className="rowactions">
          <button type="button" className="link" onClick={() => { setEditing(toForm(t)); scrollTo(0, 0); }}>Edit</button>
          <button type="button" className="link danger" onClick={() => confirm(`Delete the ${t.symbol} trade of ${t.entry_date}? This cannot be undone.`) && run(() => store().deleteTrade(t))}>Delete</button>
          <small>{t.published ? 'Published' : 'Draft'}</small></span>} />
        <h2>Your figures</h2>
        <Dashboard trades={trades} capital={Number(settings.starting_capital)} />
        <Settings key={JSON.stringify(settings)} value={settings} onSaved={load} />
      </>}
      {viewing && <Detail trade={viewing} getImages={p => store().imageUrls(p)} onClose={() => setViewing(null)} />}
    </main>
  );
}
