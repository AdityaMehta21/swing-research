// Two back ends with the same methods: Supabase (real) and this browser (practice mode).
import { createClient } from '@supabase/supabase-js';
import { demoTrades } from './demo.js';

const cfg = () => window.SITE;
export const isLive = () => !!(cfg().supabaseUrl && cfg().supabaseKey);
export const emptySettings = { starting_capital: 0, sebi_reg_number: '', performance_cleared: false };

/* ---------- practice mode: stored in this browser only (IndexedDB holds screenshots too) ---------- */
function idb(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('practice-journal', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('kv');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('kv', mode), req = run(tx.objectStore('kv'));
      tx.oncomplete = () => { resolve(req.result); open.result.close(); };
      tx.onerror = tx.onabort = () => reject(tx.error);
    };
  });
}
const get = async (k, fallback) => (await idb('readonly', s => s.get(k))) ?? fallback;
const put = (k, v) => idb('readwrite', s => s.put(v, k));
const toDataUrl = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); });

const local = {
  isAdmin: async () => true,
  signIn: async () => {}, signOut: async () => {},
  trades: () => get('trades', demoTrades),
  settings: () => get('settings', { ...emptySettings, starting_capital: 200000 }),
  async saveTrade(t) {
    const all = await local.trades();
    const row = { ...t, id: t.id || crypto.randomUUID() };
    await put('trades', t.id ? all.map(x => (x.id === t.id ? row : x)) : [...all, row]);
  },
  async deleteTrade(t) { await put('trades', (await local.trades()).filter(x => x.id !== t.id)); },
  saveSettings: s => put('settings', s),
  upload: toDataUrl,
  imageUrls: async paths => paths,
  clearDemo: async () => put('trades', (await local.trades()).filter(t => !String(t.id).startsWith('demo-')))
};

/* ---------- Supabase ---------- */
let client;
const db = () => (client ||= createClient(cfg().supabaseUrl, cfg().supabaseKey));
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const columns = ['symbol','instrument','side','entry_date','entry_price','exit_date','exit_price','quantity','charges','mark_price','reasoning','candles','screenshots','published'];

const remote = {
  async isAdmin() {
    const { data: { session } } = await db().auth.getSession();
    return session ? !!ok(await db().rpc('is_admin')) : false;
  },
  async signIn(email, password) { ok(await db().auth.signInWithPassword({ email, password })); },
  async signOut() { await db().auth.signOut(); },
  async trades() {
    const all = [];
    for (let from = 0; ; from += 1000) {
      const page = ok(await db().from('trades').select('*').order('entry_date').order('id').range(from, from + 999));
      all.push(...page);
      if (page.length < 1000) return all;
    }
  },
  async settings() { return ok(await db().from('settings').select('starting_capital,sebi_reg_number,performance_cleared').single()); },
  async saveTrade(t) {
    const row = Object.fromEntries(columns.map(c => [c, t[c]]));
    ok(await (t.id ? db().from('trades').update(row).eq('id', t.id).select().single() : db().from('trades').insert(row).select().single()));
  },
  async deleteTrade(t) {
    ok(await db().from('trades').delete().eq('id', t.id));
    if (t.screenshots?.length) ok(await db().storage.from('shots').remove(t.screenshots));
  },
  async saveSettings(s) { ok(await db().from('settings').update(s).eq('id', true).select().single()); },
  async upload(file) {
    const path = `${crypto.randomUUID()}.${file.type.split('/')[1]}`;
    ok(await db().storage.from('shots').upload(path, file, { contentType: file.type }));
    return path;
  },
  async imageUrls(paths) {
    if (!paths.length) return [];
    return ok(await db().storage.from('shots').createSignedUrls(paths, 3600)).map(x => x.signedUrl).filter(Boolean);
  },
  async removeImages(paths) { if (paths.length) ok(await db().storage.from('shots').remove(paths)); }
};

export const store = () => (isLive() ? remote : local);

/* What a visitor sees: real trades only when the database releases them, otherwise the demo. */
export async function publicData() {
  if (isLive()) {
    try {
      const [settings, trades] = await Promise.all([remote.settings(), remote.trades()]);
      const visible = trades.filter(t => t.published);
      if (settings.performance_cleared && settings.sebi_reg_number && visible.length) return { demo: false, trades: visible, settings };
      return { demo: true, trades: demoTrades, settings: { ...emptySettings, sebi_reg_number: settings.sebi_reg_number, starting_capital: 200000 } };
    } catch (e) {
      console.error(e);
      return { demo: true, trades: demoTrades, settings: { ...emptySettings, starting_capital: 200000 } };
    }
  }
  return { demo: true, trades: demoTrades, settings: { ...emptySettings, starting_capital: 200000 } };
}
