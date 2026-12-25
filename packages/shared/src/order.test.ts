import { describe, expect, it } from "vitest";
import { ALLERGENS, MENU } from "./menu";
import { canChangeStatus, MAX_QTY, parseNewOrder, TABLE_COUNT } from "./order";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  guest: "22222222-2222-4222-8222-222222222222",
  table: 7,
  items: [{ id: "pierogi", qty: 2 }],
  note: "  bez cebuli ",
};

describe("parseNewOrder", () => {
  it("bierze nazwę i cenę z menu, a nie z telefonu", () => {
    const r = parseNewOrder({ ...base, items: [{ id: "pierogi", qty: 2, price: 1, name: "Homar" }] });
    expect(r).toEqual({
      ok: true,
      order: { ...base, note: "bez cebuli", items: [{ id: "pierogi", name: "Pierogi ruskie", price: 28, qty: 2 }] },
    });
  });

  it.each([
    ["pusty koszyk", { items: [] }],
    ["nieznane danie", { items: [{ id: "homar", qty: 1 }] }],
    ["to samo danie dwa razy", { items: [{ id: "pierogi", qty: 1 }, { id: "pierogi", qty: 1 }] }],
    ["zero sztuk", { items: [{ id: "pierogi", qty: 0 }] }],
    ["ułamek sztuki", { items: [{ id: "pierogi", qty: 1.5 }] }],
    ["za dużo sztuk", { items: [{ id: "pierogi", qty: MAX_QTY + 1 }] }],
    ["śmieci zamiast pozycji", { items: [null] }],
    ["stolik spoza sali", { table: TABLE_COUNT + 1 }],
    ["stolik jako tekst", { table: "7" }],
    ["zły identyfikator", { id: "abc" }],
  ])("odrzuca: %s", (_, change) => {
    expect(parseNewOrder({ ...base, ...change }).ok).toBe(false);
  });
});

describe("stany zamówienia", () => {
  it("kuchnia nie pominie przyjęcia zamówienia", () => {
    expect(canChangeStatus("new", "cooking")).toBe(true);
    expect(canChangeStatus("new", "ready")).toBe(false);
    expect(canChangeStatus("rejected", "cooking")).toBe(false);
  });
  it("cofa dokładnie jeden krok", () => {
    expect(canChangeStatus("served", "ready")).toBe(true);
    expect(canChangeStatus("rejected", "new")).toBe(true);
    expect(canChangeStatus("served", "new")).toBe(false);
  });
});

it("menu ma unikalne identyfikatory i istniejące alergeny", () => {
  expect(new Set(MENU.map((d) => d.id)).size).toBe(MENU.length);
  for (const d of MENU) for (const a of d.allergens) expect(ALLERGENS[a - 1]).toBeDefined();
});
