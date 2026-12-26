# Menu QR

Gość skanuje kod na stoliku, wybiera dania i wysyła zamówienie, a kuchnia widzi je od razu. Status wraca na telefon na żywo.

**Na żywo: https://restaurant.jyn.com.pl**

Bez płatności, bez zakładania konta i bez instalowania aplikacji.

## Co działa

- **Telefon gościa** (`/menu?stolik=7`): lista dań, karta z obrazkiem i pełnym opisem po dotknięciu, oznaczanie dań z wybranymi alergenami, koszyk, uwagi i status na żywo.
- **Ekran kuchni** (`/kuchnia`): trzy kolumny (nowe, w kuchni, do wydania), dźwięk przy nowym zamówieniu, cofanie pomyłki i ekran, który nie gaśnie.
- **Demo** (`/`): telefon i kuchnia obok siebie oraz kod QR do sprawdzenia na własnym telefonie. Każdy odwiedzający dostaje osobną restaurację, która znika po 24 godzinach.

Aplikacja działa po polsku i angielsku: język idzie za ustawieniem przeglądarki, a zmienia go przycisk w nagłówku. Teksty leżą w `apps/web/src/i18n`.

Menu, ceny i alergeny są przykładowe. Leżą w `packages/shared/src/menu.ts`.

## Zamówienie z domu

Ktoś może sfotografować kod i zamówić z domu, dlatego kuchnia przyjmuje każde zamówienie ręcznie i widzi przy nim jedno z dwóch oznaczeń:

- **Z lokalu:** telefon jest w tej samej sieci co lokal.
- **Sprawdź stolik:** telefon jest gdzie indziej albo na internecie komórkowym. Obsługa potwierdza zamówienie na miejscu.

Strona nie może odczytać nazwy sieci Wi-Fi, więc serwer porównuje publiczne adresy IP (dla IPv6 pierwsze 64 bity). Sieć lokalu zapisuje się przyciskiem na ekranie kuchni. Adresu gościa nie przechowujemy.

To podpowiedź dla obsługi, a nie zabezpieczenie. „Sprawdź stolik” pojawi się też u gościa w lokalu, gdy:

- używa VPN-u albo Prywatnego przekazywania iCloud,
- lokal dostał nowy adres IP (ekran kuchni pokaże wtedy, że trzeba zapisać sieć jeszcze raz),
- telefon łączy się przez IPv6, a kuchnia przez IPv4, albo odwrotnie.

## Jak to jest zbudowane

```
packages/shared   menu, stany zamówienia, sprawdzanie danych (wspólne dla obu stron)
apps/web          React, TypeScript, Vite, Zustand, PWA
apps/worker       Cloudflare Worker i Durable Object „Restauracja”
e2e               testy Playwright na zbudowanym kliencie i lokalnym Workerze
```

- Jeden Durable Object to jeden lokal. Zamówienia trzyma w SQLite i tylko on zmienia ich stan.
- Telefon wysyła identyfikatory dań i liczby. Nazwy i ceny serwer bierze z własnego menu.
- Zmiany idą przez HTTP, a WebSocket tylko rozsyła pełny stan. Po zerwaniu połączenia wystarczy połączyć się ponownie.
- Telefon nadaje zamówieniu identyfikator, więc podwójne dotknięcie albo zgubiona odpowiedź nie tworzy drugiego zamówienia.
- Gość widzi tylko zamówienia ze swojego telefonu. Kuchnia wymaga hasła i podpisanego tokenu.

## Uruchomienie

Potrzebny jest Node 22.

```bash
npm install
cp apps/worker/.dev.vars.example apps/worker/.dev.vars   # wstaw własne wartości
npm run dev                                              # http://localhost:5318
```

Testy:

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run build && npm run test:e2e
```

## Wdrożenie na Cloudflare

```bash
npx wrangler login
npm run deploy
cd apps/worker
npx wrangler secret put TOKEN_SECRET       # np. wynik: openssl rand -hex 32
npx wrangler secret put KITCHEN_PASSWORD   # hasło do /kuchnia
```

Demo działa bez `KITCHEN_PASSWORD`. Po wdrożeniu zaloguj się na `/kuchnia` w Wi-Fi lokalu i zapisz sieć.
