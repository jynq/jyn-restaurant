# Menu QR

[English](README.md) | **Polski**

Gość skanuje kod na stoliku, wybiera dania i wysyła zamówienie; kuchnia widzi je od razu, a status wraca na telefon na żywo. Bez płatności, kont i instalowania aplikacji.

**Na żywo:** https://restaurant.jyn.com.pl

## Funkcje

- Gość (`/menu?stolik=7`): menu z obrazkami, oznaczanie alergenów, koszyk, uwagi i status na żywo
- Kuchnia (`/kuchnia`): trzy kolumny, dźwięk przy nowym zamówieniu, cofanie i ekran, który nie gaśnie
- Demo (`/`): telefon i kuchnia obok siebie; każdy odwiedzający dostaje osobną restaurację na 24 godziny
- po polsku i angielsku; przykładowe menu w `packages/shared/src/menu.ts`

Każde zamówienie jest oznaczone jako z lokalu albo „sprawdź stolik” na podstawie publicznych adresów IP. To podpowiedź dla obsługi, a nie zabezpieczenie.

## Instalacja

Wymaga Node.js 22.

```bash
git clone https://github.com/jynq/jyn-restaurant.git
cd jyn-restaurant
npm install
cp apps/worker/.dev.vars.example apps/worker/.dev.vars
npm run dev   # http://localhost:5318
```

## Testy i build

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run build && npm run test:e2e
```

## Wdrożenie (Cloudflare)

```bash
npx wrangler login
npm run deploy
cd apps/worker
npx wrangler secret put TOKEN_SECRET       # openssl rand -hex 32
npx wrangler secret put KITCHEN_PASSWORD   # hasło do /kuchnia
```

Po wdrożeniu zaloguj się na `/kuchnia` w Wi-Fi lokalu i zapisz sieć.

## Struktura

`packages/shared` (menu, stany zamówienia, walidacja), `apps/web` (PWA w React), `apps/worker` (Cloudflare Worker z Durable Object), `e2e` (Playwright).
