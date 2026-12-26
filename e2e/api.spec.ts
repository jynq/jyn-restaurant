import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const newOrder = (table: number, extra = {}) => ({
  id: randomUUID(), guest: randomUUID(), table, items: [{ id: "kompot", qty: 1 }], note: "", ...extra,
});
const ORDERS = "/api/restaurants/glowny/orders";

test("without a token nobody can change orders or the venue network", async ({ request }) => {
  const { order } = await (await request.post(ORDERS, { data: newOrder(10) })).json();
  const status = `${ORDERS}/${order.id}/status`;
  const change = { from: "new", to: "cooking" };
  expect((await request.post(status, { data: change })).status()).toBe(401);
  expect((await request.post("/api/restaurants/glowny/network")).status()).toBe(401);
  expect((await request.post("/api/restaurants/glowny/login", { data: { password: "zle" } })).status()).toBe(401);
  const { token } = await (await request.post("/api/demo")).json();
  const headers = { authorization: `Bearer ${token}` };
  expect((await request.post(status, { data: change, headers })).status()).toBe(401);
});

test("the demo network switch selects the badge", async ({ request }) => {
  const demo = await (await request.post("/api/demo")).json();
  for (const simulateOnSite of [true, false]) {
    const response = await request.post(`/api/restaurants/${demo.restaurant}/orders`, { data: newOrder(1, { simulateOnSite }) });
    expect((await response.json()).order.onSite).toBe(simulateOnSite);
  }
});

test("a retry returns the same order and another phone cannot take it over", async ({ request }) => {
  const data = newOrder(12);
  const first = await (await request.post(ORDERS, { data })).json();
  const again = await (await request.post(ORDERS, { data })).json();
  expect(again.order.number).toBe(first.order.number);
  expect((await request.post(ORDERS, { data: { ...data, guest: randomUUID() } })).status()).toBe(409);
});

test("a fourth unaccepted order from a table has to wait", async ({ request }) => {
  for (let index = 0; index < 3; index++) expect((await request.post(ORDERS, { data: newOrder(13) })).status()).toBe(201);
  expect((await request.post(ORDERS, { data: newOrder(13) })).status()).toBe(429);
  expect((await request.post(ORDERS, { data: newOrder(14) })).status()).toBe(201);
});

test("the kitchen cannot skip a status and a second screen cannot overwrite the first", async ({ request }) => {
  const demo = await (await request.post("/api/demo")).json();
  const base = `/api/restaurants/${demo.restaurant}/orders`;
  const { order } = await (await request.post(base, { data: newOrder(1) })).json();
  const headers = { authorization: `Bearer ${demo.token}` };
  const change = async (from: string, to: string) => (await request.post(`${base}/${order.id}/status`, { data: { from, to }, headers })).status();
  expect(await change("new", "ready")).toBe(400);
  expect(await change("new", "cooking")).toBe(200);
  expect(await change("new", "rejected")).toBe(409);
});

test("a forged role in the live connection does not open the kitchen", async () => {
  const url = "ws://localhost:8799/parties/restauracja/glowny?role=kitchen&token=x";
  const socket = new WebSocket(url, { headers: { "x-restaurant-role": "kitchen" } } as never);
  const messages: unknown[] = [];
  socket.onmessage = (event) => messages.push(event.data);
  const code = await new Promise<number>((resolve) => (socket.onclose = (event) => resolve(event.code)));
  expect(code).toBe(4401);
  expect(messages).toEqual([]);
});
