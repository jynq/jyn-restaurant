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

test("demo: an order travels from the phone to the kitchen and the status comes back", async ({ page }) => {
  await page.goto("/");
  const guest = page.frameLocator("iframe.phone");
  const kitchen = page.frameLocator("iframe.tablet");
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
  await ticket.getByRole("button", { name: "Gotowe" }).click();
  await expect(guest.getByRole("heading", { name: "Gotowe" })).toBeVisible();
  await kitchen.getByRole("button", { name: /^Cofnij/ }).click();
  await expect(guest.getByRole("heading", { name: "W kuchni" })).toBeVisible();

  await ticket.getByRole("button", { name: "Gotowe" }).click();
  await ticket.getByRole("button", { name: "Wydane" }).click();
  await expect(guest.getByRole("heading", { name: "Podane" })).toBeVisible();
  await expect(ticket).toBeHidden();
  await page.getByLabel("Poza lokalem").check();
  await guest.getByRole("button", { name: "Domów coś jeszcze" }).click();
  await guest.getByRole("button", { name: "Dodaj: Żurek" }).click();
  await guest.getByRole("button", { name: /Zamówienie \(1\)/ }).click();
  await guest.getByRole("button", { name: "Zamów za 22 zł" }).click();
  await expect(kitchen.getByRole("article")).toContainText("Sprawdź stolik");
  await expect(guest.getByText("Obsługa podejdzie do stolika")).toBeVisible();
  await page.reload();
  await expect(kitchen.getByRole("article")).toContainText("Żurek");
});

test("real venue: password, saved network and both badges", async ({ browser }) => {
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
  const response = await guest.request.post("/api/restaurants/glowny/orders", {
    headers: { "cf-connecting-ip": "198.51.100.9" },
    data: { id: randomUUID(), guest: randomUUID(), table: 8, items: [{ id: "kompot", qty: 1 }], simulateOnSite: true, onSite: true },
  });
  expect((await response.json()).order.onSite).toBe(false);
  await expect(kitchen.getByRole("article", { name: /stolik 8/ })).toContainText("Sprawdź stolik");
  await kitchen.reload();
  await expect(kitchen.getByRole("article", { name: /stolik 3/ })).toBeVisible();
  const stranger = await openPhone(browser, "/menu?stolik=3");
  await expect(stranger.getByRole("heading", { name: "Zupy" })).toBeVisible();
  await stranger.waitForTimeout(700);
  await expect(stranger.getByText(/Zamówienie nr/)).toHaveCount(0);
});

test("lost server response: sending again does not duplicate the order", async ({ browser }) => {
  const kitchen = await openKitchen(browser);
  const guest = await openPhone(browser, "/menu?stolik=4");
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

test("the menu works offline and the cart waits for the network", async ({ browser }) => {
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

test("a bad QR code and an expired demo say what to do", async ({ page }) => {
  await page.goto("/menu?stolik=999");
  await expect(page.getByRole("heading", { name: "Nie wiemy, przy którym stoliku siedzisz" })).toBeVisible();
  await page.goto("/menu?stolik=1&lokal=demo-aaaaaaaaaaaaaaaa");
  await expect(page.getByRole("heading", { name: "To demo już wygasło" })).toBeVisible();
});

test("360 px phone: nothing overflows the screen", async ({ browser }) => {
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

test("dark theme: follows the system until the button switches the demo with its frames", async ({ page }) => {
  const background = (scope: { locator: Page["locator"] }) => scope.locator("body").evaluate((element) => getComputedStyle(element).backgroundColor);
  const guest = page.frameLocator("iframe.phone");
  const kitchen = page.frameLocator("iframe.tablet");
  const DARK = "rgb(17, 26, 38)";
  const LIGHT = "rgb(255, 255, 255)";

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(guest.getByRole("heading", { name: "Zupy" })).toBeVisible();
  expect(await background(guest)).toBe(LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => background(guest)).toBe(DARK);
  await page.emulateMedia({ colorScheme: "light" });

  await page.getByRole("button", { name: "Ciemny wygląd" }).click();
  await expect.poll(() => background(guest)).toBe(DARK);
  await expect.poll(() => background(kitchen)).toBe(DARK);

  await page.reload();
  await expect(guest.getByRole("heading", { name: "Zupy" })).toBeVisible();
  expect(await background(guest)).toBe(DARK);
  await page.getByRole("button", { name: "Jasny wygląd" }).click();
  await expect.poll(() => background(guest)).toBe(LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.getByRole("button", { name: "Ciemny wygląd" })).toBeVisible();
  expect(await background(guest)).toBe(LIGHT);
});

test("language: follows the browser and the button switches the demo with its frames", async ({ browser }) => {
  const page = await (await browser.newContext({ locale: "en-US" })).newPage();
  await page.goto("/");
  const guest = page.frameLocator("iframe.phone");
  const kitchen = page.frameLocator("iframe.tablet");
  await expect(guest.getByRole("heading", { name: "Soups" })).toBeVisible();
  await expect(kitchen.getByRole("heading", { name: /^To serve/ })).toBeVisible();
  await expect(page).toHaveTitle("QR Menu");

  await page.getByRole("button", { name: "Zmień język na polski" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  await expect(guest.getByRole("heading", { name: "Zupy" })).toBeVisible();
  await expect(kitchen.getByRole("heading", { name: /^Do wydania/ })).toBeVisible();

  await page.reload();
  await expect(guest.getByRole("heading", { name: "Zupy" })).toBeVisible();
});

test("the JYN logo links to the portfolio", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "<JYN/>" })).toHaveAttribute("href", "https://jyn.com.pl/");
  await page.goto("/menu?stolik=2");
  await expect(page.getByRole("link", { name: "<JYN/>" })).toHaveAttribute("href", "https://jyn.com.pl/");
});

test("the kitchen returns to the login screen when its session expires", async ({ browser }) => {
  const kitchen = await openKitchen(browser);
  const guest = await openPhone(browser, "/menu?stolik=15");
  await order(guest, "Kompot");
  await kitchen.route("**/status", (route) => route.fulfill({ status: 401, json: { error: "kitchen_login_required" } }));
  await kitchen.getByRole("article", { name: /stolik 15/ }).getByRole("button", { name: /przyjmij/i }).click();
  await expect(kitchen.getByLabel("Hasło")).toBeVisible();
});

test("an undo made outdated by another screen disappears", async ({ browser }) => {
  const first = await openKitchen(browser);
  const second = await openKitchen(browser);
  const guest = await openPhone(browser, "/menu?stolik=16");
  await order(guest, "Kompot");
  const ticket = (page: Page) => page.getByRole("article", { name: /stolik 16/ });
  await ticket(first).getByRole("button", { name: /przyjmij/i }).click();
  await ticket(second).getByRole("button", { name: "Gotowe" }).click();
  await expect(ticket(first).getByRole("button", { name: "Wydane" })).toBeVisible();
  await first.getByRole("button", { name: /^Cofnij/ }).click();
  await expect(first.getByRole("alert")).toContainText("Ktoś już zmienił");
  await expect(first.getByRole("button", { name: /^Cofnij/ })).toBeHidden();
});

test("the navigation marks the chosen category, including the last one", async ({ browser }) => {
  const guest = await openPhone(browser, "/menu?stolik=17");
  for (const name of ["Desery", "Napoje", "Zupy"]) {
    const link = guest.getByRole("link", { name, exact: true });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "true");
  }
});
