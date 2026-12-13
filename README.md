# Lead Intel setup site

The paid storefront for Lead Intel. Visitors pick a plan, pay with Stripe Checkout, and get a download page with a
one-click installer for Windows or macOS/Linux. The installer sets Lead Intel up **on the buyer's own computer**
and only asks for their AI API key.

There is no database: Stripe is the record of who paid. The download page and download links check the Stripe
Checkout Session on every request, so a link only works for a completed, paid checkout.

## How it fits together

```
pricing page  ->  POST /api/checkout  ->  Stripe Checkout  ->  /success?session_id=cs_...
                                                                   |
                                     /api/download/windows|unix?session_id=cs_...
                                                                   |
                       installers/windows.bat or installers/unix.sh with the plan + repo filled in
                                                                   |
               buyer runs it -> downloads Node.js + the public GitHub repo -> asks for API key -> builds -> shortcuts
```

- **Plans, prices and perks:** `src/lib/plans.ts` (prices in cents, one-time payments).
- **Installer templates:** `installers/`. Placeholders like `__LEADINTEL_TIER__` are filled per download.
- Perks are enforced by the installer: Pro and Agency get the updater shortcut; Agency also gets start-on-login and
  the demo-site publishing setup.

## Run it locally

```bash
npm install
cp .env.example .env.local    # set SOURCE_REPO, and DEV_FAKE_CHECKOUT="1" to skip Stripe
npm run dev -- -p 3001
```

With `DEV_FAKE_CHECKOUT="1"` every "Get" button goes straight to a working download page (only in `next dev`;
it is ignored in production builds).

```bash
npm test          # installer template tests
npm run typecheck
npm run build
```

## Go live (Vercel)

1. Publish the open-source Lead Intel repo on GitHub as **public**. The installers download
   `https://github.com/<SOURCE_REPO>/archive/refs/heads/<SOURCE_REF>.zip`, so it must be public.
2. Push this folder to its own repo and import it in Vercel.
3. Set environment variables in Vercel:
   - `SITE_URL`: your production URL, e.g. `https://leadintel.example.com`
   - `SOURCE_REPO`: e.g. `your-github-name/lead-intel`
   - `SOURCE_REF`: `main`
   - `STRIPE_SECRET_KEY`: start with `sk_test_...`, switch to `sk_live_...` when ready
   - `CURRENCY`: e.g. `usd`
4. Test a purchase with Stripe's test card `4242 4242 4242 4242`, download both installers, run one.
5. Swap in the live key.

No Stripe webhook or product setup is needed: prices come from `src/lib/plans.ts`.

## Installer options (for testing)

| Variable | Effect |
| --- | --- |
| `LEADINTEL_HOME` | Install somewhere other than `~/LeadIntel` |
| `LEADINTEL_NONINTERACTIVE=1` | Answer every question with its default |
| `LEADINTEL_LLM_BASE_URL` / `_API_KEY` / `_MODEL` | API key settings for unattended installs |
| `LEADINTEL_NO_SHORTCUTS=1` | Don't create shortcuts / launchers / autostart |
| `LEADINTEL_SOURCE_ZIP` (Windows) / `LEADINTEL_SOURCE_TGZ` (macOS/Linux) | Install from a local archive instead of GitHub |
