import type { Order } from "./order";

/** Lokal otwierany bez parametru `lokal`: adres z kodu QR to wtedy samo `/menu?stolik=7`. */
export const MAIN_RESTAURANT = "glowny";
/** Lokale demo mają losowy adres, więc odwiedzający nie widzą swoich zamówień nawzajem. */
export const DEMO_ID = /^demo-[a-z0-9]{16}$/;
export const isRestaurantId = (id: string) => id === MAIN_RESTAURANT || DEMO_ID.test(id);

/** Kody zamknięcia WebSocketu, po których klient nie próbuje się łączyć ponownie. */
export const CLOSE_UNAUTHORIZED = 4401;
export const CLOSE_NOT_FOUND = 4404;

export interface VenueNetwork {
  /** Czy sieć lokalu jest zapisana. */
  saved: boolean;
  /** Czy to urządzenie jest teraz w zapisanej sieci. */
  here: boolean;
}

/** Serwer wysyła zawsze pełny stan, więc po zerwaniu połączenia nic nie trzeba doganiać. */
export type ServerMessage =
  | { type: "kitchen"; orders: Order[]; network: VenueNetwork }
  | { type: "guest"; orders: Order[] };
