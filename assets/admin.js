/* Admin screen. Being able to open this page grants nothing: every action is checked in the database. */
(function () {
  "use strict";
  const S = window.SITE, $ = id => document.getElementById(id), el = S.el, say = t => ($("msg").textContent = t);
  if (!(S.supabase.url && S.supabase.anonKey)) { $("login").hidden = true; return say("No database is configured. This page is used in stage 2."); }
  const db = window.supabase.createClient(S.supabase.url, S.supabase.anonKey);
  $("login").addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { error } = await db.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") });
    error ? say(error.message) : load();
  });
  $("signout").addEventListener("click", async () => { await db.auth.signOut(); location.reload(); });

  const row = (cells, tag = "td") => el("tr", {}, ...cells.map(c => (c instanceof Node ? el(tag, {}, c) : el(tag, { text: c ?? "" }))));
  async function load() {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return;
    const admin = await db.rpc("is_admin");
    if (admin.error || !admin.data) return say("This account is not an admin.");
    $("login").hidden = true; $("panel").hidden = false; say("");
    const [pay, prof, sub] = await Promise.all([
      db.from("payments").select("*").eq("status", "pending").order("created_at"),
      db.from("profiles").select("*"),
      db.from("subscriptions").select("*").order("ends_at")
    ]);
    const failed = pay.error || prof.error || sub.error;
    if (failed) return say(failed.message);
    const who = Object.fromEntries(prof.data.map(p => [p.user_id, p]));
    const act = (id, ok) => {
      const b = el("button", { type: "button", class: ok ? "btn" : "btn line", text: ok ? "Approve" : "Reject" });
      b.addEventListener("click", async () => {
        const note = ok ? "" : prompt("Reason shown to the subscriber:");
        if (!ok && note === null) return;
        if (ok && !confirm("Have you seen this UTR and amount in your bank statement?")) return;
        b.disabled = true;
        const { error } = await db.rpc("review_payment", { p_id: id, p_approve: ok, p_note: note });
        if (error) return say(error.message);
        load();
      });
      return b;
    };
    $("pending").replaceChildren(row(["Submitted", "Name", "Amount", "UTR", "", ""], "th"),
      ...pay.data.map(p => row([new Date(p.created_at).toLocaleString("en-IN"), who[p.user_id]?.full_name, "₹" + p.amount_inr, p.utr, act(p.id, true), act(p.id, false)])));
    $("subs").replaceChildren(row(["Name", "Mobile", "Risk", "Capital", "Active until"], "th"),
      ...sub.data.map(s => { const p = who[s.user_id] || {}; return row([p.full_name, p.phone, p.risk_tolerance, p.capital_band, new Date(s.ends_at).toLocaleDateString("en-IN")]); }));
  }
  $("post-form").addEventListener("submit", async e => {
    e.preventDefault();
    if (!confirm("Publish to subscribers? Published reports cannot be edited or deleted here.")) return;
    const { error } = await db.from("research_posts").insert(Object.fromEntries(new FormData(e.target)));
    say(error ? error.message : "Published.");
    if (!error) e.target.reset();
  });
  $("backup").addEventListener("click", async () => {
    const out = {};
    for (const t of ["profiles", "consents", "plans", "payments", "subscriptions", "research_posts"]) {
      out[t] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db.from(t).select("*").range(from, from + 999);
        if (error) return say("Backup failed on " + t + ": " + error.message);
        out[t].push(...data);
        if (data.length < 1000) break;
      }
    }
    const a = el("a", { href: URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" })), download: "backup-" + new Date().toISOString().slice(0, 10) + ".json" });
    a.click(); URL.revokeObjectURL(a.href); say("Backup downloaded. It contains personal data: do not put it in GitHub.");
  });
  load();
})();
