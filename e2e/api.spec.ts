import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const newOrder = (table: number, extra = {}) => ({
  id: randomUUID(), guest: randomUUID(), table, items: [{ id: "kompot", qty: 1 }], note: "", ...extra,
});
const ORDERS = "/api/restaurants/glowny/orders";

test("bez tokenu nikt nie rusza zamówień ani sieci lokalu", async ({ request }) => {
  const { order } = await (await request.post(ORDERS, { data: newOrder(10) })).json();
  const status = `${ORDERS}/${order.id}/status`;
  const change = { from: "new", to: "cooking" };
  expect((await request.post(status, { data: change })).status()).toBe(401);
  expect((await request.post("/api/restaurants/glowny/network")).status()).toBe(401);
  expect((await request.post("/api/restaurants/glowny/login", { data: { password: "zle" } })).status()).toBe(401);

  // token z demo nie otwiera kuchni prawdziwego lokalu
  const { token } = await (await request.post("/api/demo")).json();
  const headers = { authorization: `Bearer ${token}` };
  expect((await request.post(status, { data: change, headers })).status()).toBe(401);
});

test("w demo przełącznik sieci wybiera oznaczenie", async ({ request }) => {
  const demo = await (await request.post("/api/demo")).json();
  for (const simulateOnSite of [true, false]) {
    const res = await request.post(`/api/restaurants/${demo.restaurant}/orders`, { data: newOrder(1, { simulateOnSite }) });
    expect((await res.json()).order.onSite).toBe(simulateOnSite);
  }
});

test("powtórka zwraca to samo zamówienie, a cudzy telefon go nie przejmie", async ({ request }) => {
  const data = newOrder(12);
  const first = await (await request.post(ORDERS, { data })).json();
  const again = await (await request.post(ORDERS, { data })).json();
  expect(again.order.number).toBe(first.order.number);
  expect((await request.post(ORDERS, { data: { ...data, guest: randomUUID() } })).status()).toBe(409);
});

test("czwarte nieprzyjęte zamówienie ze stolika czeka", async ({ request }) => {
  for (let i = 0; i < 3; i++) expect((await request.post(ORDERS, { data: newOrder(13) })).status()).toBe(201);
  expect((await request.post(ORDERS, { data: newOrder(13) })).status()).toBe(429);
  expect((await request.post(ORDERS, { data: newOrder(14) })).status()).toBe(201);
});

test("kuchnia nie przeskoczy stanu, a drugi ekran nie nadpisze pierwszego", async ({ request }) => {
  const demo = await (await request.post("/api/demo")).json();
  const base = `/api/restaurants/${demo.restaurant}/orders`;
  const { order } = await (await request.post(base, { data: newOrder(1) })).json();
  const headers = { authorization: `Bearer ${demo.token}` };
  const change = async (from: string, to: string) => (await request.post(`${base}/${order.id}/status`, { data: { from, to }, headers })).status();
  expect(await change("new", "ready")).toBe(400);
  expect(await change("new", "cooking")).toBe(200);
  expect(await change("new", "rejected")).toBe(409);
});

test("podrobiona rola w połączeniu na żywo nie otwiera kuchni", async () => {
  const url = "ws://localhost:8799/parties/restauracja/glowny?role=kitchen&token=x";
  const socket = new WebSocket(url, { headers: { "x-restaurant-role": "kitchen" } } as never);
  const messages: unknown[] = [];
  socket.onmessage = (e) => messages.push(e.data);
  const code = await new Promise<number>((resolve) => (socket.onclose = (e) => resolve(e.code)));
  expect(code).toBe(4401);
  expect(messages).toEqual([]);
});
