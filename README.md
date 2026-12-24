# Trading portfolio

React + Vite site with a private trade journal. Supabase (free plan) stores trades and screenshots.

## Read this first: what may be public

This is my reading of the rules as of December 2026, not legal advice.

- Without SEBI registration you may not sell stock research or claim returns. So real trades and P&L stay private,
  visitors see **labelled demo data**, and the services are shown as not yet on sale.
- Registered Research Analysts may show past performance only as verified under SEBI's PaRRVA framework.
  Registration alone does not clear your old trades. Confirm what you may show, and in what form, before switching it on.
- The database releases published trades only when **both** an `INH` number and the clearance box are saved.
  It cannot check that either is true. That responsibility is yours.
- GitHub Pages is not meant for a site run mainly for commercial transactions. When you start selling, move the
  built `dist/` folder to Netlify or Cloudflare Pages (check their current free terms).

## Run it on your computer

Needs Node.js 20.19 or newer.

    npm ci
    npm run dev      # open the address it prints; add #admin for the dashboard
    npm test         # checks the calculations
    npm run build    # production files in dist/

With Supabase not configured, the admin runs in **practice mode**: everything works, saved only in your browser.
It is not protected by a password because nothing in it leaves your device.

## Your details

Edit `public/config.js`: email, WhatsApp number (digits with country code), LinkedIn. These are public, so
consider a separate work email and number.

## Deploy (GitHub Pages)

1. Repository **Settings > Pages > Build and deployment > Source: GitHub Actions**.
2. Push to `main` (or run the "Deploy to GitHub Pages" workflow from the Actions tab).
3. The site appears at `https://adityamehta21.github.io/swing-research/`. Turn on "Enforce HTTPS".

You can edit `public/config.js` on github.com; saving it redeploys the site.

## Connect the database (needed to keep real trades)

1. Create a project at supabase.com (Mumbai region). Use two-factor login.
2. SQL Editor: paste and run `supabase/schema.sql` once. Do not run `tests/rules.sql`.
3. Authentication > Users > Add user: your email and a long password, with auto-confirm.
4. SQL Editor: `insert into admins select id from auth.users where email = 'you@example.com';`
5. Authentication settings: **turn off "Allow new users to sign up"**.
6. Project Settings > API: copy the project URL and the **anon / publishable** key into `public/config.js`.
   Never use the `service_role` / secret key.
7. Open `https://…/swing-research/#admin` and sign in.
8. Check it: enter a test trade, open the site in a private window (you should still see only demo data), delete it.

Practice-mode entries are not copied to Supabase.

## Everyday use

- **Add a trade:** #admin > Add trade. Leave both exit fields blank while open.
- **Chart:** paste daily `date,open,high,low,close` lines. Screenshots: PNG/JPG/WebP up to 2 MB.
  Remove account numbers, names and balances from screenshots first.
- **Publish:** tick "Publish this analysis" on a trade. It becomes public only if Settings is also cleared.
- **Open positions:** unrealized P&L uses the "latest price" you type. There is no live price feed.
- **Backup:** "Download backup" weekly. It holds trades and settings, not the screenshot files; keep originals.
- **Pausing:** free Supabase projects pause after about a week without activity, and have no automatic backup.
  While paused the site shows demo data. Resume it from the Supabase dashboard.

## How figures are calculated

- Realized P&L = (exit − entry) × quantity (reversed for shorts) − charges, closed trades only.
- Win rate = closed trades above zero ÷ all closed trades.
- Drawdown = largest fall from a peak in cumulative realized P&L. It ignores open positions.
- Monthly return = month's realized P&L ÷ (starting capital + earlier realized P&L). Deposits and withdrawals
  are not tracked, and this is not a verified return.
- Partial exits: record each exited lot as its own trade. Enter option quantity in units, not lots.
