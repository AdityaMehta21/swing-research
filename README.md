# Chart studies

React + Vite site with a private admin. Supabase (free plan) stores chart studies and screenshots.

## Read this first: keeping it educational

This is my reading of the rules as of December 2026, not legal advice. You are not SEBI registered, so:

- Show only charts whose newest price is **more than 30 days old**. The site and database enforce the date you
  enter; they cannot read a screenshot, so crop it to end on that date.
- No profit, loss, returns, win rate, quantities or account screenshots. Crop entry/exit prices and P&L labels.
- No view on where a price goes next, and no "buy", "sell" or "target".
- "Educational" does not protect content that works as a tip. Ask a compliance professional to look at a few entries.

## Run it on your computer

Needs Node.js 20.19 or newer.

    npm ci
    npm run dev      # open the address it prints; add #admin for the dashboard
    npm test         # checks the 30-day rule and filters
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

## Connect the database (needed to publish from #admin)

1. Create a project at supabase.com (Mumbai region). Use two-factor login.
2. SQL Editor: paste and run `supabase/schema.sql` once. Do not run `tests/rules.sql`.
3. Authentication > Users > Add user: your email and a long password, with auto-confirm.
4. SQL Editor: `insert into admins select id from auth.users where email = 'you@example.com';`
5. Authentication settings: **turn off "Allow new users to sign up"**.
6. Project Settings > API: copy the project URL and the **anon / publishable** key into `public/config.js`.
   Never use the `service_role` / secret key.
7. Open `https://…/swing-research/#admin` and sign in.
8. Check it: add a draft chart, open the site in a private window (it must not appear), then delete it.

Practice-mode charts are not copied to Supabase.

## Everyday use

- **Add a chart:** #admin > Add chart. Upload a screenshot, enter the last date visible on it, write your reading.
- **Publish:** tick "Publish on the site". Anything 30 days old or newer can only be saved as a draft.
- **Without a database:** put an image in `public/charts/` and add an entry to `public/studies.js`.
- **Pausing:** free Supabase projects pause after about a week without activity and have no automatic backup.
  Keep your original screenshots and notes.
