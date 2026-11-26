# household-budget-site-20261126

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/amjoice/household-budget-site-20261126/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/amjoice/household-budget-site-20261126/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

**HearthLedger — every household coin, counted at the hearth.** A complete household budget site: a dashboard (income vs spending, savings rate, spending donut, 6-month trend), transactions with add/edit/delete, search and filters, per-category budgets with progress bars and over-budget warnings (plus a 50/30/20 check), savings goals as jars, a bills & subscriptions tracker, reports with cash-flow history and insights, and settings for currency and household members. Data persists in the browser's local storage with JSON export/import. The site is plain static files under `app/` with no build step and no network requests — vanilla JS and hand-rolled SVG charts.

## Run it

```sh
node serve.ts          # serves app/ at http://localhost:8080
```

Hand the entry in (copies `app/` and `screenshots/` to `out/` and writes `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Requires Node.js 22.18 or later. No dependencies to install.

## Layout

- `app/index.html` — page shell, header, navigation
- `app/style.css` — the whole design system (cream/pine/amber, responsive, phone layout)
- `app/format.js` — money, date and text formatting helpers
- `app/store.js` — seed household data, local-storage persistence, monthly calculations
- `app/charts.js` — SVG chart builders (donut, trend, bars, rings, sparklines)
- `app/views.js` — one renderer per page (dashboard, transactions, budgets, goals, bills, reports, settings)
- `app/main.js` — hash router and interactive controls
- `main.ts` — hand-in program (writes the dossier via `vendor/makefun-frontend.ts`)
- `screenshots/` — 4 screenshots of the site running (desktop + phone)

---

Entered on [make.fun](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards
