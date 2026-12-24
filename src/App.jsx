import { useEffect, useState } from 'react';
import { Dashboard, DemoNote, Detail, History } from './Trades.jsx';
import Admin from './Admin.jsx';
import { publicData, store } from './store.js';

const sections = [['performance', 'Performance'], ['history', 'Trades'], ['services', 'Services'], ['contact', 'Contact']];
const services = [
  ['Technical analysis', 'Trend, structure, support, resistance and volume read on the timeframe that matters to the question.'],
  ['Stock research', 'A written view of one company’s chart and context, with the assumptions and risks spelled out.'],
  ['Swing trade analysis', 'Setups held for days to weeks: trigger, invalidation level and position risk.'],
  ['Chart pattern identification', 'Bases, breakouts, pullbacks and failed moves, marked on the chart with reasons.']
];

function Contact({ registered }) {
  const S = window.SITE;
  const wa = /^\d{10,15}$/.test(S.whatsapp) ? `https://wa.me/${S.whatsapp}` : '';
  return (
    <>
      <p className="lede">{registered ? 'Tell me the stock or question, your timeframe and when you need it.' : 'Write to me about analyst roles, internships or feedback on my analysis. I am not taking paid research work until I am registered with SEBI.'}</p>
      <div className="actions">
        {S.email && <a className="btn" href={`mailto:${S.email}?subject=${encodeURIComponent('Enquiry from your website')}`}>Email me</a>}
        {wa && <a className="btn line" href={wa} target="_blank" rel="noreferrer">Message on WhatsApp</a>}
        {/^https:\/\//.test(S.linkedin) && <a className="btn line" href={S.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
      </div>
      {!S.email && !wa && <p className="empty">Contact links are not set up yet.</p>}
    </>
  );
}

export default function App() {
  const S = window.SITE;
  const [route, setRoute] = useState(location.hash);
  const [data, setData] = useState(null);
  const [trade, setTrade] = useState(null);
  useEffect(() => {
    const on = () => setRoute(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const admin = route === '#admin';
  useEffect(() => { if (!admin) publicData().then(setData); }, [admin]);
  useEffect(() => { if (data && route.length > 1) document.getElementById(route.slice(1))?.scrollIntoView(); }, [!!data, route]);

  if (admin) return <Admin />;
  const registered = /^INH\d{9}$/.test(data?.settings.sebi_reg_number || '');
  return (
    <>
      <header className="top"><div className="wrap">
        <a className="brand" href="#home">{S.name}</a>
        <nav aria-label="Main">{sections.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}</nav>
      </div></header>
      <main>
        <section id="home" className="hero"><div className="wrap">
          <h1>Price action first. A written reason for every trade.</h1>
          <p className="lede">I am {S.name}, a technical analyst and swing trader in {S.city}. I work with price action, swing setups, options and classical technical analysis, and I record why each position was opened and closed.</p>
          <div className="actions"><a className="btn" href="#contact">Contact me</a><a className="btn line" href="#history">See how I analyse a trade</a></div>
        </div></section>
        {!data ? <p className="wrap empty">Loading trades…</p> : <>
          <section id="performance"><div className="wrap"><h2>Performance</h2><DemoNote demo={data.demo} /><Dashboard trades={data.trades} capital={Number(data.settings.starting_capital)} /></div></section>
          <section id="history"><div className="wrap"><h2>Trade history</h2><DemoNote demo={data.demo} /><History trades={data.trades} onOpen={setTrade} /></div></section>
        </>}
        <section id="services"><div className="wrap">
          <h2>Services</h2>
          {!registered && <p className="note">These are not yet on sale. Paid stock research in India requires SEBI registration.</p>}
          <ul className="services">{services.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ul>
        </div></section>
        <section id="contact"><div className="wrap"><h2>Contact</h2><Contact registered={registered} /></div></section>
      </main>
      <footer><div className="wrap">
        <p>{registered ? `SEBI Research Analyst registration ${data.settings.sebi_reg_number}. Registration granted by SEBI and NISM certification do not guarantee performance or returns. Investments in the securities market are subject to market risks.` : 'I am not registered with SEBI as a Research Analyst or Investment Adviser. Nothing here is investment advice or a recommendation to buy, sell or hold any security.'}</p>
        <p>No analytics or advertising cookies. <a href="#admin">Admin</a></p>
      </div></footer>
      {trade && <Detail trade={trade} demo={data.demo} getImages={p => (data.demo ? Promise.resolve([]) : store().imageUrls(p))} onClose={() => setTrade(null)} />}
    </>
  );
}
