import { dishById, MAX_QTY, orderTotal, type Order } from "@jyn-restaurant/shared";
import { createStore } from "zustand";
import { persist } from "zustand/middleware";
import { ApiError, sendOrder } from "../api";
import { connectLive, type Connection } from "../live";
import { simulatedOnSite } from "../simulation";

type Cart = Record<string, number>;

interface GuestState {
  /** Losowy klucz tego telefonu: kto go zna, widzi te zamówienia. */
  guest: string;
  cart: Cart;
  note: string;
  avoid: number[];
  /** Zamówienie wysłane bez odpowiedzi. Ta sama treść idzie drugi raz z tym samym id, więc się nie zdubluje. */
  pending: { id: string; content: string } | null;
  orders: Order[];
  connection: Connection;
  sending: boolean;
  error: string;
  add: (dish: string, qty: number) => void;
  setNote: (note: string) => void;
  toggleAvoid: (allergen: number) => void;
  clearError: () => void;
  /** true, gdy serwer przyjął zamówienie. */
  send: () => Promise<boolean>;
  connect: () => () => void;
}

const contentOf = (table: number, cart: Cart, note: string) =>
  JSON.stringify([table, Object.entries(cart).sort(([a], [b]) => a.localeCompare(b)), note.trim()]);

export const cartItems = (cart: Cart) =>
  Object.entries(cart).flatMap(([id, qty]) => {
    const dish = dishById(id); // danie mogło zniknąć z menu od ostatniej wizyty
    return dish ? [{ ...dish, qty }] : [];
  });
export const cartCount = (cart: Cart) => cartItems(cart).reduce((n, i) => n + i.qty, 0);
export const cartTotal = (cart: Cart) => orderTotal(cartItems(cart));

/** `preview` = podgląd telefonu na stronie demo, gdzie sieć lokalu wybiera przełącznik. */
export function createGuestStore(restaurant: string, table: number, preview: boolean) {
  return createStore<GuestState>()(
    persist(
      (set, get) => {
        /** Serwer ma już to zamówienie: czyścimy koszyk, chyba że gość zdążył go zmienić. */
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
          error: "",
          add: (dish, qty) =>
            set(({ cart }) => {
              const { [dish]: had = 0, ...rest } = cart;
              const next = Math.min(MAX_QTY, had + qty);
              return { cart: next > 0 ? { ...cart, [dish]: next } : rest, error: "" };
            }),
          setNote: (note) => set({ note }),
          toggleAvoid: (a) => set(({ avoid }) => ({ avoid: avoid.includes(a) ? avoid.filter((x) => x !== a) : [...avoid, a] })),
          clearError: () => set({ error: "" }),
          send: async () => {
            const { sending, cart, note, guest, pending } = get();
            const items = cartItems(cart).map(({ id, qty }) => ({ id, qty }));
            if (sending || items.length === 0) return false;
            const content = contentOf(table, cart, note);
            const id = pending?.content === content ? pending.id : crypto.randomUUID();
            set({ sending: true, error: "", pending: { id, content } });
            try {
              const { order } = await sendOrder(restaurant, {
                id, guest, table, items, note, ...(preview ? { simulateOnSite: simulatedOnSite(restaurant) } : {}),
              });
              settle(id);
              // Stan przychodzi też przez WebSocket; dopisujemy od razu, gdyby był chwilowo zerwany.
              set(({ orders }) => ({ orders: orders.some((o) => o.id === order.id) ? orders : [order, ...orders] }));
              return true;
            } catch (e) {
              const error = e instanceof ApiError ? e : new ApiError("Coś poszło nie tak. Spróbuj ponownie.", 0);
              // Odmowa serwera jest pewna; bez odpowiedzi zamówienie mogło dojść, więc id zostaje.
              set({ error: error.message, ...(error.status >= 400 && error.status < 500 ? { pending: null } : {}) });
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
              onMessage: (m) => {
                if (m.type !== "guest") return;
                set({ orders: m.orders });
                const { pending } = get();
                if (pending && m.orders.some((o) => o.id === pending.id)) settle(pending.id);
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
