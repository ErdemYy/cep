<p align="center">
  <img src="docs/showcase/app-icon.png" width="104" height="104" alt="Cep app icon">
</p>

<h1 align="center">Cep</h1>

<p align="center">
  <strong>Your money, your control.</strong><br>
  A private, local-first personal finance app for phone, tablet and desktop.
</p>

<p align="center">
  <a href="https://cep-app.iz-app.workers.dev"><strong>Open the live app →</strong></a>
  &nbsp;·&nbsp;
  <a href="README_TR.md">Türkçe</a>
</p>

<p align="center">
  <a href="https://github.com/ErdemYy/cep/actions/workflows/ci.yml"><img src="https://github.com/ErdemYy/cep/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <img src="docs/marketing/en/hero.webp" alt="Cep: real app screens in light and dark themes">
</p>

---

## Why Cep?

Most finance apps want an account, a bank login and your data on their servers. **Cep wants none of that.**

Cep keeps every record in your own browser. There is no sign-up, no backend, no analytics and no ads. You get a calm, beautiful place to track accounts, cards, installments, subscriptions, budgets and goals. It works offline and installs on your home screen like a native app.

|  |  |
|---|---|
| 🔒 **Private by design** | No account, no server, no trackers. Your data never leaves your device unless you export it. |
| 🧮 **Correct to the cent** | Integer money math. Transfers and card payments are never double-counted. |
| 📱 **Works everywhere** | Installable PWA for iPhone, iPad, Android and desktop. Fully offline. |
| 🛡️ **Encrypted backups** | AES-256-GCM `.cepbackup` files with integrity checks and atomic restore. |

---

## A closer look

<p align="center"><img src="docs/marketing/en/01-overview.webp" alt="Your whole financial picture at a glance"></p>

**Everything at a glance.** Net worth across all accounts, this month's income and spending compared day by day with last month, upcoming payments and recent activity, all on one screen in light or dark.

<p align="center"><img src="docs/marketing/en/02-cards.webp" alt="Credit cards, statements and installments"></p>

**Credit cards done right.** Statement cycles, due dates, limit usage and statement status. Installment plans add up to the exact cent. A card purchase is an expense once, and paying the card is never counted again. Cep never asks for a card number or CVV.

<p align="center"><img src="docs/marketing/en/03-budget.webp" alt="Budgets, savings goals and subscriptions"></p>

**Budgets and goals that keep you honest.** Monthly category limits with live progress. Savings goals show a realistic finish date. Subscriptions come from 35 name-only templates, and you enter your own amounts.

<p align="center"><img src="docs/marketing/en/04-analytics.webp" alt="Analytics"></p>

**See where your money goes.** Category breakdowns, cumulative spending, six-month trends and net-worth history. Plain-language insights are drawn only from your own data, never advice.

<p align="center"><img src="docs/marketing/en/05-privacy.webp" alt="Privacy first"></p>

**Your data stays with you.** Encrypted backups, one-tap amount hiding and an optional PIN screen lock. A strict Content Security Policy blocks outbound connections, and automated tests confirm the app makes no external requests.

<p align="center"><img src="docs/marketing/en/06-devices.webp" alt="Phone, tablet and desktop"></p>

**One app, every screen.** Bottom navigation on phones and a sidebar on tablets and desktops. No app store required.

---

## Features

**Money in, money out**
- Income, expenses, transfers, refunds and balance adjustments
- Categories, notes and optional receipt photos (location and other metadata are stripped)
- Recurring transactions you confirm or skip, never posted silently

**Accounts and cards**
- Checking, cash, savings, investment and foreign-currency accounts
- Credit cards with statement cycles, due dates, limit usage and status
- Installment plans, debts and receivables, and manually valued assets

**Planning**
- Monthly budgets with category limits and copy-from-last-month
- Savings goals as earmarks, never double-counted in net worth
- Subscriptions with pause, cancel and skip
- Finance calendar with ICS export

**Insight and tools**
- Analytics for spending, income and cash flow with fair equal-day comparisons
- Calculators for savings time, the 50/30/20 split, and simple and compound interest
- Multi-currency (TRY default; USD, EUR, GBP) with rates you enter yourself

**Data**
- CSV import with column mapping, validation preview, duplicate detection and undo
- CSV export protected against formula injection
- On-device PDF reports with full Turkish character support
- Encrypted backups and atomic restore

**Experience**
- Light, dark and system themes
- Offline-first PWA with an in-app update prompt
- Hide-amounts privacy mode and an optional 6-digit PIN lock

## More screens

| Dashboard (light) | Dashboard (dark) | Analytics |
|---|---|---|
| ![Light dashboard](docs/showcase/light-dashboard.webp) | ![Dark dashboard](docs/showcase/dark-dashboard.webp) | ![Analytics](docs/showcase/analytics.webp) |
| **Accounts** | **Credit card** | **Transactions** |
| ![Accounts](docs/showcase/accounts.webp) | ![Credit card](docs/showcase/credit-cards.webp) | ![Transactions](docs/showcase/transactions.webp) |
| **Subscriptions** | **Budget** | **Savings goals** |
| ![Subscriptions](docs/showcase/subscriptions.webp) | ![Budget](docs/showcase/budgets.webp) | ![Savings goals](docs/showcase/savings-goals.webp) |

<sub>All images are real Cep screens with synthetic demo data, captured in browser emulation. No real financial data is shown.</sub>

## Get Cep

Open **https://cep-app.iz-app.workers.dev**. Cep is free and needs no sign-up.

- **iPhone / iPad:** open the link in Safari, tap Share, then *Add to Home Screen* ([guide](docs/IPHONE_INSTALLATION_TR.md))
- **Android:** open the link in Chrome, then *Install app* ([guide](docs/ANDROID_INSTALLATION_TR.md))
- **Desktop:** use the install icon in the address bar of Chrome or Edge

## How the money math works

- Every amount is an **integer in minor units** (kuruş/cents). There is no floating-point money anywhere.
- Each transaction type's effect on balances and on statistics is defined **in one place**: [`src/domain/ledger.ts`](src/domain/ledger.ts).
- Balances are **derived** from transactions and never stored, so they cannot drift.
- Transfers are neutral. A card purchase is an expense once, and a card payment is not an expense: **no double counting**.
- Installments always add up to the purchase amount. Savings goals are earmarks.

Deep dives: [Ledger rules](docs/LEDGER_RULES.md) · [Money engine](docs/MONEY_ENGINE.md) · [Credit cards](docs/CREDIT_CARD_ENGINE.md) · [Installments](docs/INSTALLMENT_ENGINE.md) · [Architecture](docs/ARCHITECTURE.md)

## Privacy & security

- Data lives only in your browser's IndexedDB. Cloudflare serves static files and never receives your data.
- Cep never asks for bank passwords, SMS codes, CVV, card PINs or full card numbers.
- Backups use AES-256-GCM with PBKDF2-SHA256 (600,000 iterations), a random salt and IV, and per-file SHA-256 checks. A wrong password changes nothing.
- CSV and PDF exports are not encrypted, and the app tells you so.

Details: [DATA_PROTECTION](docs/DATA_PROTECTION.md) · [BACKUP_FORMAT](docs/BACKUP_FORMAT.md) · [SECURITY.md](SECURITY.md)

## Honest limitations

- Cep is a **record-keeping** app. It doesn't connect to banks and doesn't move money.
- There is no cloud sync. If you lose your device without a backup, your data is gone. Back up regularly.
- Exchange rates are entered manually. There is no investment advice; calculators give estimates only.
- The PIN is a screen lock and does not encrypt the on-device database.
- On iOS, the home-screen app and Safari keep separate storage.

## Built with

React 19 · TypeScript 5.9 · Vite 7 · Dexie 4 (IndexedDB) · zod 4 · fflate · pdf-lib · lucide icons · Vitest · Playwright · Cloudflare Workers Static Assets

## Development

```bash
npm ci
npm run dev              # http://localhost:5190, includes the /__showcase demo data route
npm run typecheck && npm run lint && npm test
npm run build            # production build → dist/ (no demo data)
npm run build:showcase   # demo build for screenshots (never deployed)
npx playwright install chromium firefox webkit
npx playwright test --project=chromium --project=firefox --project=webkit
```

Regenerate visuals: `npx playwright test --project=screenshots`, then `python scripts/compose-showcase.py` and `python scripts/compose-marketing.py`.

Contributor notes: [CONTRIBUTING.md](CONTRIBUTING.md) · AI agent handoff: [AGENTS.md](AGENTS.md) · Changelog: [CHANGELOG.md](CHANGELOG.md)

## License

The project owner has not chosen a license yet. Until they do, all rights are reserved. Third-party licenses are listed in [docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md).
