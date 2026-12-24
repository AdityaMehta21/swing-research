// Two back ends with the same methods: Supabase (real) and this browser (practice mode).
import { createClient } from '@supabase/supabase-js';
import { demoStudies } from './demo.js';
import { oldEnough } from './study.js';

const cfg = () => window.SITE;
export const isLive = () => !!(cfg().supabaseUrl && cfg().supabaseKey);

function idb(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('practice-studies', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('kv');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('kv', mode), req = run(tx.objectStore('kv'));
      tx.oncomplete = () => { resolve(req.result); open.result.close(); };
      tx.onerror = tx.onabort = () => reject(tx.error);
    };
  });
}
const toDataUrl = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); });

const local = {
  isAdmin: async () => true,
  signIn: async () => {}, signOut: async () => {},
  studies: async () => (await idb('readonly', s => s.get('studies'))) ?? [],
  async save(t) {
    const all = await local.studies(), row = { ...t, id: t.id || crypto.randomUUID() };
    await idb('readwrite', s => s.put(t.id ? all.map(x => (x.id === t.id ? row : x)) : [...all, row], 'studies'));
  },
  async remove(t) { const all = await local.studies(); await idb('readwrite', s => s.put(all.filter(x => x.id !== t.id), 'studies')); },
  upload: toDataUrl,
  removeImages: async () => {}
};

let client;
const db = () => (client ||= createClient(cfg().supabaseUrl, cfg().supabaseKey));
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const columns = ['symbol', 'pattern', 'title', 'data_until', 'trigger_date', 'levels', 'reasoning', 'invalidation', 'lesson', 'candles', 'screenshots', 'published'];

const remote = {
  async isAdmin() {
    const { data: { session } } = await db().auth.getSession();
    return session ? !!ok(await db().rpc('is_admin')) : false;
  },
  async signIn(email, password) { ok(await db().auth.signInWithPassword({ email, password })); },
  async signOut() { await db().auth.signOut(); },
  async studies() {
    const all = [];
    for (let from = 0; ; from += 500) {
      const page = ok(await db().from('studies').select('*').order('data_until', { ascending: false }).order('id').range(from, from + 499));
      all.push(...page);
      if (page.length < 500) return all;
    }
  },
  async save(t) {
    const row = Object.fromEntries(columns.map(c => [c, t[c]]));
    ok(await (t.id ? db().from('studies').update(row).eq('id', t.id).select().single() : db().from('studies').insert(row).select().single()));
  },
  async remove(t) {
    ok(await db().from('studies').delete().eq('id', t.id));
    await remote.removeImages(t.screenshots || []);
  },
  async upload(file) {
    const path = `${crypto.randomUUID()}.${file.type.split('/')[1]}`;
    ok(await db().storage.from('shots').upload(path, file, { contentType: file.type }));
    return path;
  },
  async removeImages(paths) { if (paths.length) ok(await db().storage.from('shots').remove(paths)); }
};

export const store = () => (isLive() ? remote : local);

// Entries are either files in this site, data held in the browser, or private paths in Supabase.
export async function imageUrls(paths) {
  const direct = paths.filter(p => /^(data:|\.\/|https:)/.test(p));
  const stored = paths.filter(p => !direct.includes(p));
  if (!stored.length || !isLive()) return direct;
  const signed = ok(await db().storage.from('shots').createSignedUrls(stored, 3600));
  return [...direct, ...signed.map(x => x.signedUrl).filter(Boolean)];
}

/* What a visitor sees: published studies old enough to show, otherwise the invented examples. */
export async function publicData() {
  let rows = [];
  if (isLive()) {
    try { rows = (await remote.studies()).filter(s => s.published); } catch (e) { console.error(e); }
  }
  const real = [...(window.STUDIES || []), ...rows].filter(s => oldEnough(s));
  return real.length ? { demo: false, studies: real } : { demo: true, studies: demoStudies };
}
