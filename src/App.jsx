import { useEffect, useState } from 'react';
import { DemoNote, Detail, Gallery } from './Studies.jsx';
import Admin from './Admin.jsx';
import { imageUrls, publicData } from './store.js';

const sections = [['charts', 'Charts'], ['method', 'Method'], ['contact', 'Contact']];
const method = [
  ['Price action', 'What buyers and sellers actually did: trend, range, support, resistance and volume.'],
  ['Chart patterns', 'Bases, breakouts, pullbacks and failures, including the ones that did not work.'],
  ['Swing structure', 'Moves that play out over days to weeks: what sets them up and what triggers them.'],
  ['Invalidation', 'The price that shows a reading was wrong, decided before anything else.']
];

export default function App() {
  const S = window.SITE;
  const [route, setRoute] = useState(location.hash);
  const [data, setData] = useState(null);
  const [study, setStudy] = useState(null);
  useEffect(() => {
    const on = () => setRoute(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const admin = route === '#admin';
  useEffect(() => { if (!admin) publicData().then(setData); }, [admin]);
  useEffect(() => { if (data && route.length > 1) document.getElementById(route.slice(1))?.scrollIntoView(); }, [!!data, route]);
  if (admin) return <Admin />;
  const wa = /^\d{10,15}$/.test(S.whatsapp) ? `https://wa.me/${S.whatsapp}` : '';
  return (
    <>
      <header className="top"><div className="wrap">
        <a className="brand" href="#home">{S.name}</a>
        <nav aria-label="Main">{sections.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}</nav>
      </div></header>
      <main>
        <section id="home" className="hero"><div className="wrap">
          <h1>Charts I learned from, with the reasoning written out.</h1>
          <p className="lede">I am {S.name}, from {S.city}. I study price action and swing setups. These are past charts, including ones I traded, explained for education. No profit figures and no tips.</p>
          <div className="actions"><a className="btn" href="#charts">See the charts</a><a className="btn line" href="#contact">Contact me</a></div>
        </div></section>
        <section id="charts"><div className="wrap">
          <h2>Chart studies</h2>
          {!data ? <p className="empty">Loading charts…</p> : <>{data.demo && <DemoNote />}<Gallery studies={data.studies} onOpen={setStudy} /></>}
        </div></section>
        <section id="method"><div className="wrap">
          <h2>What I look at</h2>
          <ul className="method">{method.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ul>
        </div></section>
        <section id="contact"><div className="wrap">
          <h2>Contact</h2>
          <p className="lede">Questions about a chart, feedback on my reading, or an analyst role or internship: write to me. I do not give stock tips or personal advice.</p>
          <div className="actions">
            {S.email && <a className="btn" href={`mailto:${S.email}?subject=${encodeURIComponent('About your chart studies')}`}>Email me</a>}
            {wa && <a className="btn line" href={wa} target="_blank" rel="noreferrer">Message on WhatsApp</a>}
            {/^https:\/\//.test(S.linkedin) && <a className="btn line" href={S.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
          </div>
          {!S.email && !wa && <p className="empty">Contact links are not set up yet.</p>}
        </div></section>
      </main>
      <footer><div className="wrap">
        <p>For education only. I am not registered with SEBI as a Research Analyst or Investment Adviser. Nothing here is investment advice or a recommendation to buy, sell or hold any security. Real charts use price data more than 30 days old.</p>
        <p>No analytics or advertising cookies. <a href="#admin">Admin</a></p>
      </div></footer>
      {study && <Detail study={study} demo={data.demo} getImages={imageUrls} onClose={() => setStudy(null)} />}
    </>
  );
}
