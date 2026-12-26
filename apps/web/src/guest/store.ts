import { dishById, MAX_QUANTITY, orderTotal, type Order } from "@jyn-restaurant/shared";
import { createStore } from "zustand";
import { persist } from "zustand/middleware";
import { ApiError, errorCode, sendOrder, type ClientErrorCode } from "../api";
import { connectLive, type Connection } from "../live";
import { simulatedOnSite } from "../simulation";

type Cart = Record<string, number>;

interface GuestState {
  guest: string;
  cart: Cart;
  note: string;
  avoid: number[];
  pending: { id: string; content: string } | null;
  orders: Order[];
  connection: Connection;
  sending: boolean;
  error: ClientErrorCode | null;
  add: (dishId: string, quantity: number) => void;
  setNote: (note: string) => void;
  toggleAvoid: (allergen: number) => void;
  clearError: () => void;
  send: () => Promise<boolean>;
  connect: () => () => void;
}

const contentOf = (table: number, cart: Cart, note: string) =>
  JSON.stringify([table, Object.entries(cart).sort(([first], [second]) => first.localeCompare(second)), note.trim()]);

export const cartItems = (cart: Cart) =>
  Object.entries(cart).flatMap(([id, quantity]) => {
    const dish = dishById(id);
    return dish ? [{ ...dish, qty: quantity }] : [];
  });
export const cartCount = (cart: Cart) => cartItems(cart).reduce((count, item) => count + item.qty, 0);
export const cartTotal = (cart: Cart) => orderTotal(cartItems(cart));

export function createGuestStore(restaurant: string, table: number, preview: boolean) {
  return createStore<GuestState>()(
    persist(
      (set, get) => {
        const settle = (id: string) => {
          const { pending, cart, note } = get();
          if (pending?.id !== id) return;
          const unchanged = pending.content === contentOf(table, cart, note);
          set({ pending: null, ...(unchanged ? { cart: {}, note: "" } : {}) });
        };
        return {
          guest: crypto.randomUUID(),
          cart: {},
          note: "",
          avoid: [],
          pending: null,
          orders: [],
          connection: "connecting",
          sending: false,
          error: null,
          add: (dishId, quantity) =>
            set(({ cart }) => {
              const { [dishId]: current = 0, ...otherDishes } = cart;
              const next = Math.min(MAX_QUANTITY, current + quantity);
              return { cart: next > 0 ? { ...cart, [dishId]: next } : otherDishes, error: null };
            }),
          setNote: (note) => set({ note }),
          toggleAvoid: (allergen) =>
            set(({ avoid }) => ({ avoid: avoid.includes(allergen) ? avoid.filter((other) => other !== allergen) : [...avoid, allergen] })),
          clearError: () => set({ error: null }),
          send: async () => {
            const { sending, cart, note, guest, pending } = get();
            const items = cartItems(cart).map(({ id, qty }) => ({ id, qty }));
            if (sending || items.length === 0) return false;
            const content = contentOf(table, cart, note);
            const id = pending?.content === content ? pending.id : crypto.randomUUID();
            set({ sending: true, error: null, pending: { id, content } });
            try {
              const { order } = await sendOrder(restaurant, {
                id, guest, table, items, note, ...(preview ? { simulateOnSite: simulatedOnSite(restaurant) } : {}),
              });
              settle(id);
              set(({ orders }) => ({ orders: orders.some((known) => known.id === order.id) ? orders : [order, ...orders] }));
              return true;
            } catch (error) {
              // Without a definite refusal the order may have arrived, so the id is kept to make the retry idempotent.
              const refused = error instanceof ApiError && error.status >= 400 && error.status < 500;
              set({ error: errorCode(error), ...(refused ? { pending: null } : {}) });
              return false;
            } finally {
              set({ sending: false });
            }
          },
          connect: () =>
            connectLive({
              restaurant,
              query: { role: "guest", guest: get().guest },
              onConnection: (connection) => set({ connection }),
              onMessage: (message) => {
                if (message.type !== "guest") return;
                set({ orders: message.orders });
                const { pending } = get();
                if (pending && message.orders.some((order) => order.id === pending.id)) settle(pending.id);
              },
            }),
        };
      },
      {
        name: `gosc:${restaurant}`,
        partialize: ({ guest, cart, note, avoid, pending }) => ({ guest, cart, note, avoid, pending }),
      },
    ),
  );
}

export type GuestStore = ReturnType<typeof createGuestStore>;
