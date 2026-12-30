# Menu QR

**English** | [Polski](README.pl.md)

A guest scans the code on a table, picks dishes and sends the order; the kitchen sees it at once and the status returns to the phone live. No payments, accounts or app install.

**Live:** https://restaurant.jyn.com.pl

## Features

- Guest (`/menu?stolik=7`): menu with pictures, allergen marking, cart, notes and live status
- Kitchen (`/kuchnia`): three columns, sound for new orders, undo and a screen that stays on
- Demo (`/`): phone and kitchen side by side; each visitor gets a separate restaurant for 24 hours
- Polish and English; sample menu in `packages/shared/src/menu.ts`

Each order is marked as coming from inside the venue or "check the table", by comparing public IP addresses. It is a hint for staff, not a security measure.

## Installation

Requires Node.js 22.

```bash
git clone https://github.com/jynq/jyn-restaurant.git
cd jyn-restaurant
npm install
cp apps/worker/.dev.vars.example apps/worker/.dev.vars
npm run dev   # http://localhost:5318
```

## Checks and build

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run build && npm run test:e2e
```

## Deployment (Cloudflare)

```bash
npx wrangler login
npm run deploy
cd apps/worker
npx wrangler secret put TOKEN_SECRET       # openssl rand -hex 32
npx wrangler secret put KITCHEN_PASSWORD   # password for /kuchnia
```

After deploying, sign in at `/kuchnia` on the venue Wi-Fi and save the network.

## Structure

`packages/shared` (menu, order states, validation), `apps/web` (React PWA), `apps/worker` (Cloudflare Worker with a Durable Object), `e2e` (Playwright).
