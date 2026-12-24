import { useEffect, useState } from 'react';
import { Detail, Gallery } from './Studies.jsx';
import { imageUrls, isLive, store } from './store.js';
import { lagCutoff, oldEnough, parseCandles } from './study.js';

const blank = () => ({ symbol: '', pattern: '', title: '', data_until: '', trigger_date: '', levelText: '', reasoning: '', invalidation: '', lesson: '', candleText: '', screenshots: [], published: false });
const toForm = s => ({ ...s, trigger_date: s.trigger_date || '', levelText: (s.levels || []).join(', '), candleText: (s.candles || []).map(k => k.join(',')).join('\n') });

export function toStudy(f, fileCount = 0) {
  const { levelText, candleText, ...rest } = f;
  const s = { ...rest, symbol: f.symbol.trim().toUpperCase(), pattern: f.pattern.trim(), title: f.title.trim(), trigger_date: f.trigger_date || null,
    levels: levelText.split(',').map(x => x.trim()).filter(Boolean).map(Number), candles: parseCandles(candleText) };
  if (!s.symbol || !s.pattern || !s.title || !s.data_until) throw new Error('Symbol, pattern, title and last date on the chart are required.');
  if (s.levels.some(v => !(v > 0))) throw new Error('Levels must be numbers separated by commas.');
  if (!s.candles.length && !s.screenshots.length && !fileCount) throw new Error('Add a chart screenshot or price data.');
  if (s.candles.some(k => k[0] > s.data_until)) throw new Error('The price data goes past the last date you entered.');
  if (s.published && !oldEnough(s)) throw new Error(`To publish, the last date on the chart must be before ${lagCutoff()} (more than 30 days old). Save it as a draft for now.`);
  return s;
}

function StudyForm({ initial, onSaved, onCancel }) {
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
      const s = toStudy(f, added.length);
      for (const file of added) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) throw new Error(`${file.name}: use a PNG, JPG or WebP under 2 MB.`);
        uploaded.push(await store().upload(file));
      }
      await store().save({ ...s, screenshots: [...s.screenshots, ...uploaded] });
      await store().removeImages((initial.screenshots || []).filter(p => !s.screenshots.includes(p))).catch(console.error);
      onSaved();
    } catch (err) {
      await store().removeImages(uploaded).catch(console.error);
      setError(err.message); setBusy(false);
    }
  }
  return (
    <form className="panel studyform" onSubmit={submit}>
      <h3>{f.id ? `Edit ${initial.symbol}` : 'Add a chart'}</h3>
      <div className="grid3">
        {field('Stock symbol', 'symbol', { required: true, maxLength: 30 })}
        {field('Pattern', 'pattern', { required: true, maxLength: 40, placeholder: 'Base breakout' })}
        {field('Last date visible on the chart', 'data_until', { type: 'date', required: true })}
      </div>
      {field('Title: what the chart teaches', 'title', { required: true, maxLength: 120 })}
      <label>Chart screenshots (PNG, JPG or WebP, up to 2 MB each)<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={e => setAdded([...e.target.files])} /></label>
      {f.screenshots.map((p, i) => <button type="button" key={p} className="quiet" onClick={() => setF({ ...f, screenshots: f.screenshots.filter(x => x !== p) })}>Remove screenshot {i + 1}</button>)}
      <label>How I read it<textarea rows="6" maxLength="6000" value={f.reasoning} onChange={set('reasoning')} /></label>
      <label>What would have proved the reading wrong<textarea rows="2" maxLength="1000" value={f.invalidation} onChange={set('invalidation')} /></label>
      <label>Lesson<textarea rows="2" maxLength="1000" value={f.lesson} onChange={set('lesson')} /></label>
      <details><summary>Optional: draw the chart from price data</summary>
        <label>One day per line: date,open,high,low,close<textarea rows="4" value={f.candleText} onChange={set('candleText')} placeholder="2026-01-05,412,419,408,417" /></label>
        <div className="grid3">{field('Levels to draw, comma separated', 'levelText')}{field('Trigger day', 'trigger_date', { type: 'date' })}</div>
      </details>
      <label className="check"><input type="checkbox" checked={f.published} onChange={set('published')} />Publish on the site</label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save chart'}</button><button type="button" className="btn line" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

export default function Admin() {
  const [state, setState] = useState('checking');
  const [studies, setStudies] = useState([]);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [error, setError] = useState('');
  const load = async () => {
    try {
      if (!(await store().isAdmin())) return setState('out');
      setStudies(await store().studies()); setState('in'); setError('');
    } catch (e) { setError(e.message); setState(x => (x === 'checking' ? 'out' : x)); }
  };
  useEffect(() => { load(); }, []);
  async function signIn(e) {
    e.preventDefault();
    const d = new FormData(e.target);
    try { await store().signIn(d.get('email'), d.get('password')); await load(); if (!(await store().isAdmin())) setError('This account is not an admin.'); }
    catch (err) { setError(err.message); }
  }
  const remove = async s => {
    if (!confirm(`Delete "${s.title}"? This cannot be undone.`)) return;
    try { await store().remove(s); await load(); } catch (e) { setError(e.message); }
  };
  return (
    <main className="wrap admin">
      <div className="adminbar"><h1>Admin</h1><div className="actions">
        <a className="btn line" href="#home">View site</a>
        {state === 'in' && isLive() && <button type="button" className="btn line" onClick={async () => { await store().signOut(); setStudies([]); setState('out'); }}>Sign out</button>}
      </div></div>
      {!isLive() && <p className="demo"><strong>Practice mode.</strong> Charts added here are saved only in this browser. Visitors cannot see them until a database is connected (see README).</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {state === 'checking' && <p className="empty">Checking sign-in…</p>}
      {state === 'out' && <form className="panel login" onSubmit={signIn}><label>Email<input type="email" name="email" required autoComplete="username" /></label><label>Password<input type="password" name="password" required autoComplete="current-password" /></label><button className="btn">Sign in</button></form>}
      {state === 'in' && <>
        {editing ? <StudyForm initial={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
          : <div className="actions"><button type="button" className="btn" onClick={() => setEditing(blank())}>Add chart</button></div>}
        <h2>Your charts</h2>
        <Gallery studies={studies} onOpen={setViewing} actions={s => <>
          <button type="button" className="link" onClick={() => { setEditing(toForm(s)); scrollTo(0, 0); }}>Edit</button>
          <button type="button" className="link danger" onClick={() => remove(s)}>Delete</button>
          <small>{s.published ? 'Published' : 'Draft'}</small></>} />
      </>}
      {viewing && <Detail study={viewing} getImages={imageUrls} onClose={() => setViewing(null)} />}
    </main>
  );
}
