import { useEffect, useRef, useState } from 'react';
import { PriceChart } from './charts.jsx';
import { filterStudies, shortDate } from './study.js';

export const DemoNote = () => <p className="demo"><strong>Examples.</strong> These companies and prices are invented. Real chart studies will replace them.</p>;

export function Gallery({ studies, onOpen, actions }) {
  const [f, setF] = useState({ stock: '', pattern: '' });
  const patterns = [...new Set(studies.map(s => s.pattern))].sort();
  const list = filterStudies(studies, f);
  return (
    <>
      <div className="filters">
        <label>Stock<input type="search" value={f.stock} placeholder="Symbol" onChange={e => setF({ ...f, stock: e.target.value })} /></label>
        <label>Pattern<select value={f.pattern} onChange={e => setF({ ...f, pattern: e.target.value })}><option value="">All patterns</option>{patterns.map(p => <option key={p}>{p}</option>)}</select></label>
      </div>
      {!list.length && <p className="empty" role="status">{studies.length ? 'No charts match these filters.' : 'No charts yet.'}</p>}
      <ul className="gallery">
        {list.map(s => (
          <li key={s.id}>
            <button type="button" onClick={() => onOpen(s)}>
              {s.candles?.length ? <PriceChart study={s} small /> : s.screenshots?.length ? <Thumb path={s.screenshots[0]} /> : <span className="nochart">No chart added</span>}
              <strong>{s.title}</strong>
              <small>{s.symbol}, {s.pattern.toLowerCase()}, up to {shortDate(s.data_until)}</small>
            </button>
            {actions && <div className="rowactions">{actions(s)}</div>}
          </li>
        ))}
      </ul>
    </>
  );
}

// Stored screenshots need a signed address, so the thumbnail asks the store for one.
function Thumb({ path }) {
  const [url, setUrl] = useState('');
  useEffect(() => { import('./store.js').then(m => m.imageUrls([path])).then(u => setUrl(u[0] || '')).catch(console.error); }, [path]);
  return url ? <img src={url} alt="" /> : <span className="nochart" />;
}

export function Detail({ study, demo, getImages, onClose }) {
  const ref = useRef(null);
  const [images, setImages] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    ref.current.showModal();
    getImages(study.screenshots || []).then(setImages).catch(e => setError(e.message));
  }, [study]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={e => e.target === ref.current && ref.current.close()} aria-label={study.title}>
      <div className="sheet">
        <header><div><h3>{study.title}</h3><small>{study.symbol}, {study.pattern.toLowerCase()}, daily chart up to {shortDate(study.data_until)}</small></div><button type="button" className="quiet" onClick={() => ref.current.close()}>Close</button></header>
        {demo && <DemoNote />}
        <PriceChart study={study} />
        {error && <p className="error">Chart images could not be loaded: {error}</p>}
        {images.length > 0 && <div className="shots">{images.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt={`${study.symbol} chart ${i + 1}`} /></a>)}</div>}
        {[['How I read it', study.reasoning], ['What would have proved the reading wrong', study.invalidation], ['Lesson', study.lesson]].map(([h, t]) => t && <div key={h}><h4>{h}</h4><p className="prose">{t}</p></div>)}
        <p className="hint">Educational study of past price action. It is not a recommendation and says nothing about future prices.</p>
      </div>
    </dialog>
  );
}
