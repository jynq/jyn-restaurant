import { describe, expect, it } from "vitest";
import { LANGUAGES } from "./language";
import { ALLERGENS, MENU } from "./menu";
import { canChangeStatus, MAX_QUANTITY, parseNewOrder, TABLE_COUNT } from "./order";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  guest: "22222222-2222-4222-8222-222222222222",
  table: 7,
  items: [{ id: "pierogi", qty: 2 }],
  note: "  bez cebuli ",
};

describe("parseNewOrder", () => {
  it("takes the name and price from the menu, not from the phone", () => {
    const result = parseNewOrder({ ...base, items: [{ id: "pierogi", qty: 2, price: 1, name: "Homar" }] });
    expect(result).toEqual({
      ok: true,
      order: { ...base, note: "bez cebuli", items: [{ id: "pierogi", name: "Pierogi ruskie", price: 28, qty: 2 }] },
    });
  });

  it.each([
    ["empty cart", { items: [] }],
    ["unknown dish", { items: [{ id: "homar", qty: 1 }] }],
    ["duplicated dish", { items: [{ id: "pierogi", qty: 1 }, { id: "pierogi", qty: 1 }] }],
    ["zero quantity", { items: [{ id: "pierogi", qty: 0 }] }],
    ["fractional quantity", { items: [{ id: "pierogi", qty: 1.5 }] }],
    ["quantity above the limit", { items: [{ id: "pierogi", qty: MAX_QUANTITY + 1 }] }],
    ["śmieci zamiast pozycji", { items: [null] }],
    ["table out of range", { table: TABLE_COUNT + 1 }],
    ["table as text", { table: "7" }],
    ["malformed id", { id: "abc" }],
  ])("rejects: %s", (_, change) => {
    expect(parseNewOrder({ ...base, ...change }).ok).toBe(false);
  });
});

describe("order statuses", () => {
  it("the kitchen cannot skip accepting an order", () => {
    expect(canChangeStatus("new", "cooking")).toBe(true);
    expect(canChangeStatus("new", "ready")).toBe(false);
    expect(canChangeStatus("rejected", "cooking")).toBe(false);
  });
  it("undoes exactly one step", () => {
    expect(canChangeStatus("served", "ready")).toBe(true);
    expect(canChangeStatus("rejected", "new")).toBe(true);
    expect(canChangeStatus("served", "new")).toBe(false);
  });
});

it("the menu has unique ids, known allergens and every translation", () => {
  expect(new Set(MENU.map((dish) => dish.id)).size).toBe(MENU.length);
  for (const dish of MENU) {
    for (const allergen of dish.allergens) expect(ALLERGENS).toContain(allergen);
    for (const language of LANGUAGES) for (const value of Object.values(dish.text[language])) expect(value).not.toBe("");
  }
});
