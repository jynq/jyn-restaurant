import { randomUUID } from "node:crypto";
import { devices, expect, test, type Browser, type Page } from "@playwright/test";

const PASSWORD = "test-haslo";
const { defaultBrowserType: _, ...phone } = devices["iPhone 13"];

async function openPhone(browser: Browser, url: string): Promise<Page> {
  const context = await browser.newContext({ ...phone, locale: "pl-PL" });
  const page = await context.newPage();
  await page.goto(url);
  return page;
}

async function openKitchen(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/kuchnia");
  await page.getByLabel("Hasło").fill(PASSWORD);
  await page.getByRole("button", { name: "Zaloguj" }).click();
  await expect(page.getByRole("heading", { name: /^Nowe/ })).toBeVisible();
  return page;
}

async function order(page: Page, dish: string) {
  await page.getByRole("button", { name: `Dodaj: ${dish}` }).click();
  await page.getByRole("button", { name: /^Zamówienie \(/ }).click();
  await page.getByRole("button", { name: /^Zamów za/ }).click();
}

test("demo: zamówienie przechodzi z telefonu do kuchni i status wraca", async ({ page }) => {
  await page.goto("/");
  const guest = page.frameLocator("iframe.phone");
  const kitchen = page.frameLocator("iframe.tablet");

  // dotknięcie dania otwiera kartę z pełnym opisem
  await guest.getByRole("button", { name: /^Pierogi ruskie/ }).click();
  const card = guest.getByRole("dialog", { name: /Pierogi ruskie/ });
  await expect(card).toContainText("Ręcznie lepione");
  await card.getByRole("button", { name: "Więcej: Pierogi ruskie" }).click();
  await card.getByRole("button", { name: "Dodaj za 56 zł" }).click();
  await expect(card).toBeHidden();

  await guest.getByRole("button", { name: "Dodaj: Lemoniada" }).click();
  await guest.getByRole("button", { name: /Zamówienie \(3\)/ }).click();
  await guest.getByLabel("Uwagi dla kuchni").fill("<b>bez</b> cebuli");
  await guest.getByRole("button", { name: "Zamów za 70 zł" }).click();
  await expect(guest.getByRole("heading", { name: "Czeka na potwierdzenie" })).toBeVisible();

  const ticket = kitchen.getByRole("article", { name: /stolik 7/ });
  await expect(ticket).toContainText("Z lokalu");
  await expect(ticket).toContainText("2× Pierogi ruskie");
  await expect(ticket).toContainText("„<b>bez</b> cebuli”");
  await ticket.getByRole("button", { name: "Przyjmij" }).click();
  await expect(guest.getByRole("heading", { name: "W kuchni" })).toBeVisible();

  // pomyłkowe kliknięcie da się cofnąć
  await ticket.getByRole("button", { name: "Gotowe" }).click();
  await expect(guest.getByRole("heading", { name: "Gotowe" })).toBeVisible();
  await kitchen.getByRole("button", { name: /^Cofnij/ }).click();
  await expect(guest.getByRole("heading", { name: "W kuchni" })).toBeVisible();

  await ticket.getByRole("button", { name: "Gotowe" }).click();
  await ticket.getByRole("button", { name: "Wydane" }).click();
  await expect(guest.getByRole("heading", { name: "Podane" })).toBeVisible();
  await expect(ticket).toBeHidden();

  // przełącznik demo pokazuje drugie oznaczenie
  await page.getByLabel("Poza lokalem").check();
  await guest.getByRole("button", { name: "Domów coś jeszcze" }).click();
  await guest.getByRole("button", { name: "Dodaj: Żurek" }).click();
  await guest.getByRole("button", { name: /Zamówienie \(1\)/ }).click();
  await guest.getByRole("button", { name: "Zamów za 22 zł" }).click();
  await expect(kitchen.getByRole("article")).toContainText("Sprawdź stolik");
  await expect(guest.getByText("Obsługa podejdzie do stolika")).toBeVisible();

  // odświeżenie nic nie gubi i nie zakłada nowego lokalu
  await page.reload();
  await expect(kitchen.getByRole("article")).toContainText("Żurek");
});

test("prawdziwy lokal: hasło, zapisana sieć i oba oznaczenia", async ({ browser }) => {
  const kitchen = await openKitchen(browser);
  const guest = await openPhone(browser, "/menu?stolik=3");

  await expect(kitchen.getByText("Nie znamy jeszcze sieci lokalu")).toBeVisible();
  await order(guest, "Kompot");
  const first = kitchen.getByRole("article", { name: /stolik 3/ });
  await expect(first).toContainText("Sprawdź stolik");
  await first.getByRole("button", { name: "Odrzuć" }).click();
  await expect(guest.getByRole("heading", { name: "Nie przyjęto" })).toBeVisible();

  await kitchen.getByRole("button", { name: "Zapisz tę sieć jako lokal" }).click();
  await expect(kitchen.getByRole("button", { name: "Zapisz tę sieć jako lokal" })).toBeHidden();
  await guest.getByRole("button", { name: "Domów coś jeszcze" }).click();
  await order(guest, "Kawa z mlekiem");
  await expect(kitchen.getByRole("article", { name: /stolik 3/ })).toContainText("Z lokalu");

  // z innego adresu IP zawsze „sprawdź stolik”, nawet gdy telefon twierdzi inaczej
  // (lokalnie nagłówek da się ustawić; na produkcji wpisuje go Cloudflare)
  const res = await guest.request.post("/api/restaurants/glowny/orders", {
    headers: { "cf-connecting-ip": "198.51.100.9" },
    data: { id: randomUUID(), guest: randomUUID(), table: 8, items: [{ id: "kompot", qty: 1 }], simulateOnSite: true, onSite: true },
  });
  expect((await res.json()).order.onSite).toBe(false);
  await expect(kitchen.getByRole("article", { name: /stolik 8/ })).toContainText("Sprawdź stolik");

  // kuchnia po odświeżeniu nadal zalogowana, gość nie widzi cudzych zamówień
  await kitchen.reload();
  await expect(kitchen.getByRole("article", { name: /stolik 3/ })).toBeVisible();
  const stranger = await openPhone(browser, "/menu?stolik=3");
  await expect(stranger.getByRole("heading", { name: "Zupy" })).toBeVisible();
  await stranger.waitForTimeout(700);
  await expect(stranger.getByText(/Zamówienie nr/)).toHaveCount(0);
});

test("zgubiona odpowiedź serwera: ponowne wysłanie nie dubluje zamówienia", async ({ browser }) => {
  const kitchen = await openKitchen(browser);
  const guest = await openPhone(browser, "/menu?stolik=4");
  // zamówienie dochodzi do serwera, ale telefon nie dostaje odpowiedzi ani stanu na żywo
  await guest.routeWebSocket(/\/parties\//, () => {});
  await guest.reload();
  let lost = false;
  await guest.route("**/orders", async (route) => {
    if (lost) return route.continue();
    lost = true;
    await route.fetch();
    await route.abort();
  });
  await order(guest, "Sernik");
  await expect(guest.getByRole("alert")).toContainText("Brak połączenia");
  await expect(kitchen.getByRole("article", { name: /stolik 4/ })).toHaveCount(1);
  await guest.getByRole("button", { name: /^Zamów za/ }).click();
  await expect(guest.getByRole("heading", { name: "Czeka na potwierdzenie" })).toBeVisible();
  await expect(kitchen.getByRole("article", { name: /stolik 4/ })).toHaveCount(1);
});

test("menu działa bez internetu, a koszyk czeka na powrót sieci", async ({ browser }) => {
  const guest = await openPhone(browser, "/menu?stolik=5");
  await guest.evaluate(() => navigator.serviceWorker.ready);
  await guest.reload();
  await guest.context().setOffline(true);
  await guest.reload();
  await order(guest, "Chłodnik");
  await expect(guest.getByRole("alert")).toContainText("Brak połączenia");
  await guest.context().setOffline(false);
  await guest.getByRole("button", { name: /^Zamów za/ }).click();
  await expect(guest.getByRole("heading", { name: "Czeka na potwierdzenie" })).toBeVisible();
});

test("zły kod QR i wygasłe demo mówią, co zrobić", async ({ page }) => {
  await page.goto("/menu?stolik=999");
  await expect(page.getByRole("heading", { name: "Nie wiemy, przy którym stoliku siedzisz" })).toBeVisible();
  await page.goto("/menu?stolik=1&lokal=demo-aaaaaaaaaaaaaaaa");
  await expect(page.getByRole("heading", { name: "To demo już wygasło" })).toBeVisible();
});

test("telefon 360 px: nic nie wystaje poza ekran", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 640 } })).newPage();
  await page.goto("/menu?stolik=6");
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: /^Placki z gulaszem/ }).click();
  await expect(page.getByRole("button", { name: "Dodaj za 36 zł" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test("ciemny wygląd: idzie za systemem, a przycisk zmienia demo razem z ramkami", async ({ page }) => {
  const background = (scope: { locator: Page["locator"] }) => scope.locator("body").evaluate((el) => getComputedStyle(el).backgroundColor);
  const guest = page.frameLocator("iframe.phone");
  const kitchen = page.frameLocator("iframe.tablet");
  const DARK = "rgb(17, 26, 38)";
  const LIGHT = "rgb(255, 255, 255)";

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(guest.getByRole("heading", { name: "Zupy" })).toBeVisible();
  expect(await background(guest)).toBe(LIGHT);

  await page.getByRole("button", { name: "Ciemny wygląd" }).click();
  await expect.poll(() => background(guest)).toBe(DARK);
  await expect.poll(() => background(kitchen)).toBe(DARK);

  await page.reload();
  await expect(guest.getByRole("heading", { name: "Zupy" })).toBeVisible();
  expect(await background(guest)).toBe(DARK);

  // powrót do ustawienia systemu kasuje wybór, więc strona znowu idzie za systemem
  await page.getByRole("button", { name: "Jasny wygląd" }).click();
  await expect.poll(() => background(guest)).toBe(LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => background(guest)).toBe(DARK);
  await expect(page.getByRole("button", { name: "Jasny wygląd" })).toBeVisible();
});
