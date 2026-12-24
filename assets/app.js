/* Subscriber area. The browser only hides things for convenience; the database enforces every rule. */
(function () {
  "use strict";
  const S = window.SITE;
  if (!(S.isRegistered && S.supabase.url && S.supabase.anonKey)) return; // stays closed
  const $ = id => document.getElementById(id), el = S.el;
  const db = window.supabase.createClient(S.supabase.url, S.supabase.anonKey);
  const say = t => ($("msg").textContent = t);
  const show = (id, on) => ($(id).hidden = !on);
  const ia = S.registration.type === "IA";
  $("closed").hidden = true;
  $("open").hidden = false;
  if (ia) { $("suitability").hidden = false; $("suitability").disabled = false; }

  $("auth-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.target), creds = { email: f.get("email"), password: f.get("password") };
    const up = e.submitter && e.submitter.value === "up";
    const { error } = up
      ? await db.auth.signUp({ ...creds, options: { emailRedirectTo: location.href.split("#")[0] } })
      : await db.auth.signInWithPassword(creds);
    if (error) return say(error.message);
    say(up ? "Check your email and open the confirmation link, then sign in." : "");
    if (!up) refresh();
  });
  $("signout").addEventListener("click", async () => { await db.auth.signOut(); location.reload(); });

  $("profile-form").addEventListener("submit", async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const { error } = await db.rpc("save_profile", { p: d });
    say(error ? "Details not saved: " + error.message : "Details saved.");
    if (!error) refresh();
  });

  let plans = [];
  function upi() {
    const p = plans.find(x => x.id === $("plan").value);
    show("upi", !!(p && S.upi.vpa));
    if (!p || !S.upi.vpa) return;
    const link = "upi://pay?" + new URLSearchParams({ pa: S.upi.vpa, pn: S.upi.payee, am: p.price_inr, cu: "INR", tn: "Subscription " + p.name }).toString().replace(/\+/g, "%20");
    const q = window.qrcode(0, "M"); q.addData(link); q.make();
    const cv = $("qr"), n = q.getModuleCount(), size = 8, quiet = 4;
    cv.width = cv.height = (n + quiet * 2) * size;
    const g = cv.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = "#000";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + quiet) * size, (r + quiet) * size, size, size);
    $("upi-text").textContent = `Pay ₹${p.price_inr} to ${S.upi.vpa} (${S.upi.payee}). Check the name in your UPI app before you confirm.`;
    $("upi-link").href = link;
  }
  $("plan").addEventListener("change", upi);

  $("pay-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { error } = await db.rpc("submit_payment", { p_plan: f.get("plan"), p_utr: f.get("utr") });
    say(error ? "Not submitted: " + error.message : "Submitted. Access starts after I verify the payment.");
    if (!error) { e.target.reset(); refresh(); }
  });

  async function refresh() {
    const { data: { session } } = await db.auth.getSession();
    show("auth", !session); show("account", !!session);
    if (!session) return;
    $("who").textContent = "Signed in as " + session.user.email;
    const [prof, pl, pay, sub] = await Promise.all([
      db.from("profiles").select("user_id").eq("user_id", session.user.id).maybeSingle(),
      db.from("plans").select("*").eq("active", true).order("price_inr"),
      db.from("payments").select("created_at,amount_inr,utr,status,note").eq("user_id", session.user.id).order("created_at", { ascending: false }),
      db.from("subscriptions").select("ends_at").eq("user_id", session.user.id).maybeSingle()
    ]);
    const failed = prof.error || pl.error || pay.error || sub.error;
    if (failed) return say("Could not load your account: " + failed.message);
    show("onboard", !prof.data);
    plans = pl.data;
    show("plans-box", !!prof.data && plans.length > 0);
    $("plan").replaceChildren(...plans.map(p => el("option", { value: p.id, text: `${p.name}, ₹${p.price_inr} for ${p.days} days` })));
    upi();
    $("payments").replaceChildren(el("tr", {}, ...["Date", "Amount", "UTR", "Status"].map(t => el("th", { text: t }))),
      ...pay.data.map(p => el("tr", {}, ...[new Date(p.created_at).toLocaleDateString("en-IN"), "₹" + p.amount_inr, p.utr, p.status + (p.note ? ": " + p.note : "")].map(t => el("td", { text: t })))));
    const active = !!(sub.data && new Date(sub.data.ends_at) > new Date());
    show("research", active);
    if (active) {
      const { data, error } = await db.from("research_posts").select("title,body,published_at").order("published_at", { ascending: false }).limit(50);
      if (error) return say("Could not load research: " + error.message);
      $("posts").replaceChildren(el("p", { text: "Active until " + new Date(sub.data.ends_at).toLocaleDateString("en-IN") }),
        ...data.map(p => el("article", {}, el("h3", { text: p.title }), el("p", { class: "tag", text: new Date(p.published_at).toLocaleString("en-IN") }), el("p", { class: "post", text: p.body }))));
    }
  }
  refresh();
})();
