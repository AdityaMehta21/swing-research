# Swing research website

Static HTML/CSS/JS. No build step. Stage 1 (portfolio) is free and ready once you add your email.
Stage 2 (paid research) stays locked until you hold a SEBI registration.

## 1. The rules that shaped it (checked December 2026)

This is my reading, not legal advice. Before launch, have a SEBI compliance professional confirm it.

| Activity | Unregistered (now) | After registration |
|---|---|---|
| Portfolio, method, coding/data freelance work | Yes | Yes |
| Paid stock research, calls, "freelance equity research" | No | Research Analyst (RA) |
| Advice fitted to a person's capital, risk and goals | No | Investment Adviser (IA) |
| Returns, win rate, P&L screenshots, track record | No | Only as verified by PaRRVA |
| Real securities in educational content | Only price data at least 30 days old, with no advice or forward view | RA/IA rules apply |

So your real trades and performance are deliberately **not** shown. The three sample studies use invented data.
"I only educate" is not a safe label if the content points to what someone should trade.

Sources:
- PaRRVA and performance claims: https://www.finseclaw.com/article/operationalisation-of-past-risk-and-return-verification-agency-parrva
- 30-day price lag: https://www.outlookmoney.com/invest/sebi-revises-norms-for-sharing-and-usage-of-price-data-for-educational-purposes
- RA requirements: https://buildwright.co.in/advisers/insights/sebi-research-analyst-eligibility-and-qualification
- IA requirements: https://gromo.in/blog/sebi-registered-investment-advisor/
- GitHub Pages limits: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
These are mostly secondary summaries. Read the SEBI master circulars (6 February 2026) before acting.

## 2. Publish stage 1 on GitHub Pages (about 15 minutes)

1. Edit `config.js`: add `email` (use a separate work address) and `linkedin`. Check the `github` link.
2. Read every page. Change any sentence that is not true of you, including the services offered.
3. On github.com create a **public** repository, e.g. `portfolio`.
4. Upload the *contents* of this folder (Add file > Upload files, drag everything). `index.html` must be at the top level.
5. Settings > Pages > Deploy from a branch > `main`, `/ (root)` > Save.
6. After a minute or two the site is at `https://USERNAME.github.io/portfolio/`. Turn on "Enforce HTTPS" if it is not on.
7. Turn on two-factor login for GitHub and your email.

Everything in the repository is public. Never put client data, a journal, backups or secret keys in it.

## 3. Day-to-day

**Preview:** `python3 -m http.server` in this folder, then open http://localhost:8000.

**Adding a chart study** (`data/studies.js`, copy an existing entry):
- `candles`: `["YYYY-MM-DD", open, high, low, close, volume]`, oldest first.
- `notes[].index`: which candle the pin points to, counting from 0.
- `zones[].start/end`: candle numbers. `levels[].price`: a horizontal line.
- For a real security set `"illustrative": false`. The page hides it until its last candle is over 30 days old,
  but the file itself is public, so do not commit it earlier. Use data you are licensed to republish.
- Describe the past only. No entry-to-exit results, no "it can go to", no current view.

**Before every upload:** `python3 tools/check.py`. It catches recent data, risky words, secrets and stray data files.
It cannot judge whether content is legal.

**Private journal:** copy `tools/journal_template.txt` to a `.csv` outside this folder, then run
`python3 tools/journal.py path/to/journal.csv`. It gives expectancy and drawdown in R (multiples of the risk taken).
Start now: an honest dated record makes you better, whatever you may later show.

## 4. Before stage 2: register

**Research Analyst** (same research for all subscribers): graduate degree, NISM Series XV, deposit of ₹1 lakh
(up to 150 clients), SEBI fees ₹2,000 + ₹3,000, application through BSE. BSE's own charges and the exam fee are extra.
**Investment Adviser** (personalised advice): graduate degree, NISM X-A and X-B, deposit of ₹1 lakh, separate application.
Part-time registration has client limits (75 for an IA).

So stage 2 is not a ₹0 step: plan for a little over ₹1 lakh, most of it the deposit.
A sensible order is RA first, IA later if you still want personalised advice.

Also ask your adviser about: the advertisement code (your website counts, and approval or reporting duties apply),
client agreement and MITC, KYC, fee caps and advance-fee limits, refunds, research disclosures, record keeping,
grievance handling, GST, and your college or employer's rules.

## 5. Switching on stage 2

**Host:** move off GitHub Pages, which does not allow sites mainly run for commercial transactions.
Netlify or Cloudflare Pages can serve this folder unchanged (check their current free terms). `_headers` adds security headers.

**Database (Supabase free plan):**
1. Create a project in the Mumbai region. Use a unique password and two-factor login.
2. SQL Editor: paste and run `supabase/schema.sql` once. Do **not** run `test_rules.sql`.
3. Authentication: keep "Confirm email" on, set minimum password length 10, set the Site URL and add your
   `research.html` address to the redirect URLs.
4. Add your own SMTP provider under Authentication. The built-in mailer only reaches your own team, a few an hour.
5. Create your own account on `research.html` (after step 7), or add it under Authentication > Users. Then:
   `insert into admins select id from auth.users where email = 'you@example.com';`
6. After SEBI grants the certificate (use `'IA'` and your `INA...` number for an adviser):
   `update app_settings set reg_type='RA', reg_number='INH.........';`
7. Fill `registration`, `supabase` (project URL and anon/publishable key) and `upi` in `config.js`.
8. Add a plan: `insert into plans values ('monthly','Monthly', 999, 30, true);` (999 is only an example).
9. Test with a second account and a ₹1 plan before inviting anyone. Then set that plan `active=false`.
10. Update `legal.html` with your MITC, refund policy, disclosures and complaint details.

**Running it:**
- Payments: open `admin.html`, find the UTR and amount **in your bank statement**, then approve or reject.
- Reminders and receipts are manual. Access ends by itself on the expiry date.
- Revoke access: `update subscriptions set ends_at = now() where user_id = '...';`
- Close the service: `update app_settings set reg_type=null, reg_number=null;`
- Backup weekly from the admin page, and export the user list from Supabase (the backup has no email addresses).
- Free projects pause after about a week of inactivity and have no automatic backup. Once people pay you, budget for the paid plan.
- Never put the `service_role` / secret key in any file of this site.
- A change to the terms needs a new version string in `save_profile` and a fresh consent from existing users.

**Data protection:** the main DPDP duties apply from 13 May 2027. Before then, have your privacy notice, consent,
deletion and breach process reviewed. Collect nothing you do not use.

## 6. Not built (on purpose, for a simple first version)

- Delivery of **individual** recommendations. Reports here go to all active subscribers. An IA service needs
  per-client advice with suitability records.
- Agreement e-signing, KYC, invoices, automatic payment checks, performance display.

## Files

`index.html`, `studies.html`, `research.html`, `admin.html`, `legal.html` pages · `config.js` settings ·
`data/studies.js` content · `assets/` design and code (libraries and fonts are local copies) ·
`supabase/` database · `tools/` checks and journal
