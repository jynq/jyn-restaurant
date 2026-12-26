import type { ErrorCode } from "./errors";
import { dishById, storedDishName } from "./menu";

export const ORDER_STATUSES = ["new", "cooking", "ready", "served", "rejected"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  new: ["cooking", "rejected"],
  cooking: ["ready"],
  ready: ["served"],
  served: [],
  rejected: [],
};

export const canChangeStatus = (from: OrderStatus, to: OrderStatus) =>
  NEXT_STATUSES[from].includes(to) || NEXT_STATUSES[to].includes(from);

export const isActive = (status: OrderStatus) => status === "new" || status === "cooking" || status === "ready";

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

export interface Order {
  id: string;
  number: number;
  table: number;
  items: OrderItem[];
  note: string;
  status: OrderStatus;
  onSite: boolean;
  createdAt: number;
}

export const TABLE_COUNT = 20;
export const MAX_QUANTITY = 20;
export const MAX_NOTE_LENGTH = 140;
export const MAX_WAITING_PER_TABLE = 3;

export const isTable = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= TABLE_COUNT;

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);

export interface NewOrder {
  id: string;
  guest: string;
  table: number;
  items: OrderItem[];
  note: string;
}

export type ParseResult = { ok: true; order: NewOrder } | { ok: false; error: ErrorCode };

export function parseNewOrder(body: Record<string, unknown>): ParseResult {
  const fail = (error: ErrorCode): ParseResult => ({ ok: false, error });
  if (!isUuid(body.id) || !isUuid(body.guest)) return fail("invalid_order");
  if (!isTable(body.table)) return fail("unknown_table");
  if (!Array.isArray(body.items) || body.items.length === 0) return fail("empty_cart");

  const items: OrderItem[] = [];
  for (const rawItem of body.items as unknown[]) {
    const { id, qty: quantity } = (rawItem && typeof rawItem === "object" ? rawItem : {}) as { id?: unknown; qty?: unknown };
    const dish = typeof id === "string" ? dishById(id) : undefined;
    if (!dish || items.some((item) => item.id === dish.id)) return fail("menu_changed");
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      return fail("invalid_quantity");
    }
    items.push({ id: dish.id, name: storedDishName(dish), price: dish.price, qty: quantity });
  }
  const note = typeof body.note === "string" ? body.note.trim().slice(0, MAX_NOTE_LENGTH) : "";
  return { ok: true, order: { id: body.id, guest: body.guest, table: body.table, items, note } };
}

export const orderTotal = (items: Pick<OrderItem, "price" | "qty">[]) =>
  items.reduce((total, item) => total + item.price * item.qty, 0);
