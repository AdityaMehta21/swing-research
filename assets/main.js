/* Shared header/footer, chart studies and the enquiry form. No data is stored or sent by this file. */
(function () {
  "use strict";
  const S = window.SITE;
  const reg = S.registration;
  const prefix = { RA: /^INH\d{9}$/, IA: /^INA\d{9}$/ };
  S.isRegistered = !!(prefix[reg.type] && prefix[reg.type].test(reg.number) && reg.registeredName && reg.grievanceEmail);

  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === "text" ? (n.textContent = v) : n.setAttribute(k, v);
    n.append(...kids);
    return n;
  };
  const NS = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs = {}, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  S.el = el;

  const page = document.body.dataset.page;
  const links = [["index.html", "Home", "home"], ["studies.html", "Chart studies", "studies"], ["index.html#hire", "Hire me", ""], ["research.html", "Research service", "research"], ["legal.html", "Disclosures", "legal"]];
  const nav = el("nav", { "aria-label": "Main" }, ...links.map(([h, t, id]) => el("a", id === page ? { href: h, text: t, "aria-current": "page" } : { href: h, text: t })));
  document.querySelector("header.top").append(el("div", { class: "wrap" }, el("a", { class: "brand", href: "index.html", text: S.name }), nav));

  const status = S.isRegistered
    ? `${reg.registeredName}, SEBI registration ${reg.number}${reg.validity ? " (" + reg.validity + ")" : ""}. Registration granted by SEBI and NISM certification do not guarantee performance or returns. Investment in securities market is subject to market risks. Read all related documents carefully before investing.`
    : "I am not registered with SEBI as a Research Analyst or Investment Adviser. Nothing on this site is investment advice or a recommendation to buy, sell or hold any security.";
  document.querySelector("footer").append(el("div", { class: "wrap" }, el("p", { text: status }), el("p", {}, el("a", { href: "legal.html", text: "Disclaimer, privacy and terms" }))));
  document.querySelectorAll("[data-status]").forEach(n => (n.textContent = status));
  document.querySelectorAll("[data-city]").forEach(n => (n.textContent = S.city));

  /* ---------- chart ---------- */
  function draw(study, width, active, pick) {
    const W = Math.max(300, width), H = Math.round(Math.min(470, Math.max(300, W * 0.58)));
    const c = study.candles, pad = { l: 6, r: 46, t: 34, b: 22 }, volH = 44;
    const prices = c.flatMap(k => [k[2], k[3]]).concat((study.levels || []).map(l => l.price));
    const lo = Math.min(...prices), hi = Math.max(...prices), m = (hi - lo) * 0.06 || 1;
    const plotB = H - pad.b - volH;
    const step = (W - pad.l - pad.r) / c.length;
    const x = i => pad.l + step * (i + 0.5);
    const y = p => pad.t + ((hi + m - p) / (hi - lo + 2 * m)) * (plotB - pad.t);
    const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img", "aria-label": `${study.symbol}: ${study.title}` });
    for (let i = 0; i <= 4; i++) {
      const p = lo + ((hi - lo) * i) / 4;
      svg.append(sv("line", { x1: pad.l, x2: W - pad.r, y1: y(p), y2: y(p), class: "grid" }), sv("text", { x: W - pad.r + 6, y: y(p) + 4 }, Math.round(p)));
    }
    (study.zones || []).forEach(z => svg.append(sv("rect", { x: x(z.start) - step / 2, width: step * (z.end - z.start + 1), y: y(z.high), height: y(z.low) - y(z.high), class: "zone" })));
    const vmax = Math.max(...c.map(k => k[5] || 0)) || 1;
    c.forEach((k, i) => {
      const [, o, h, l, cl, v] = k, dir = cl >= o ? "up" : "down", bw = Math.max(1.5, step * 0.62);
      svg.append(sv("line", { x1: x(i), x2: x(i), y1: y(h), y2: y(l), class: dir }),
        sv("rect", { x: x(i) - bw / 2, width: bw, y: y(Math.max(o, cl)), height: Math.max(1, Math.abs(y(o) - y(cl))), class: dir }),
        sv("rect", { x: x(i) - bw / 2, width: bw, y: H - pad.b - ((v || 0) / vmax) * volH, height: ((v || 0) / vmax) * volH, class: dir + " vol" }));
    });
    (study.levels || []).forEach(l => svg.append(sv("line", { x1: pad.l, x2: W - pad.r, y1: y(l.price), y2: y(l.price), class: "level" }), sv("text", { x: pad.l + 4, y: y(l.price) - 6, class: "lvltext" }, l.label)));
    [[0, "start"], [c.length - 1, "end"]].forEach(([i, a]) => svg.append(sv("text", { x: x(i), y: H - 6, "text-anchor": a }, c[i][0])));
    study.notes.forEach((note, n) => {
      const cx = x(note.index), top = y(c[note.index][2]), cy = Math.max(14, top - 28);
      const g = sv("g", { class: "pin" + (n === active ? " on" : "") });
      g.append(sv("line", { x1: cx, x2: cx, y1: cy + 11, y2: top - 2 }), sv("circle", { cx, cy, r: 11 }), sv("text", { x: cx, y: cy + 4, "text-anchor": "middle" }, n + 1));
      g.addEventListener("click", () => pick(n));
      svg.append(g);
    });
    return svg;
  }

  /* Real studies stay hidden until every price in them is more than 30 days old. */
  const publishable = s => s.illustrative || (Date.now() - new Date(s.candles[s.candles.length - 1][0]).getTime()) / 864e5 > 30;

  function studyView(study) {
    let active = 0;
    const plot = el("div", { class: "plot" }), box = el("div"), title = el("h3"), text = el("p", { "aria-live": "polite" });
    const buttons = study.notes.map((n, i) => {
      const b = el("button", { type: "button", class: "step", text: i + 1, "aria-label": `Note ${i + 1}: ${n.title}` });
      b.addEventListener("click", () => show(i));
      return b;
    });
    const cap = el("div", { class: "cap" }, el("span", { text: `${study.symbol}, daily` }), el("span", { text: study.illustrative ? "Illustrative data, not a real security" : "Historical study, prices over 30 days old" }));
    plot.append(cap, box);
    function show(i) {
      active = i;
      title.textContent = study.notes[i].title;
      text.textContent = study.notes[i].text;
      buttons.forEach((b, n) => b.setAttribute("aria-pressed", n === i));
      render();
    }
    let last = 0;
    function render() { last = box.clientWidth || plot.clientWidth - 24; box.replaceChildren(draw(study, last, active, show)); }
    new ResizeObserver(() => { if (box.clientWidth && Math.abs(box.clientWidth - last) > 4) render(); }).observe(box);
    const view = el("div", { class: "study" }, plot, el("aside", {}, title, text, el("div", { class: "steps" }, ...buttons)));
    queueMicrotask(() => show(0));
    return view;
  }

  const studies = (window.STUDIES || []).filter(publishable);
  const hero = document.getElementById("hero-study");
  if (hero && studies[0]) hero.append(studyView(studies[0]));

  const list = document.getElementById("study-list");
  if (list) {
    const filters = document.getElementById("filters");
    const render = kind => {
      list.replaceChildren(...studies.filter(s => !kind || s.pattern === kind).map(s => el("section", { id: s.slug },
        el("h2", { text: s.title }), el("p", { class: "tag", text: s.pattern }), studyView(s),
        el("dl", { class: "after" },
          el("div", {}, el("dt", { text: "What would have proved the idea wrong" }), el("dd", { text: s.wrongIf })),
          el("div", {}, el("dt", { text: "What I take from it" }), el("dd", { text: s.lesson }))))));
      filters.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.kind === kind));
    };
    ["", ...new Set(studies.map(s => s.pattern))].forEach(k => {
      const b = el("button", { type: "button", text: k || "All patterns", "data-kind": k });
      b.addEventListener("click", () => render(k));
      filters.append(b);
    });
    render("");
  }

  /* ---------- enquiry: opens the visitor's own email app ---------- */
  const form = document.getElementById("enquiry");
  if (form) {
    const msg = form.querySelector(".msg");
    if (S.linkedin || S.github) {
      const p = document.getElementById("profiles");
      [["LinkedIn", S.linkedin], ["GitHub", S.github]].filter(a => /^https:\/\//.test(a[1])).forEach(([t, h]) => p.append(el("a", { href: h, text: t, rel: "noopener", target: "_blank" }), " "));
    }
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (!S.email) { msg.textContent = "The contact address has not been set up yet."; return; }
      const d = new FormData(form);
      const body = `${d.get("details")}\n\nFrom: ${d.get("name")}`;
      location.href = `mailto:${S.email}?subject=${encodeURIComponent("Project enquiry: " + d.get("kind"))}&body=${encodeURIComponent(body)}`;
      msg.textContent = `Your email app should now open. If it does not, write to ${S.email}.`;
    });
  }
})();
