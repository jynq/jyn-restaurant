import type { Order } from "./order";

export const MAIN_RESTAURANT = "glowny";
export const DEMO_ID = /^demo-[a-z0-9]{16}$/;
export const isRestaurantId = (id: string) => id === MAIN_RESTAURANT || DEMO_ID.test(id);

export const CLOSE_UNAUTHORIZED = 4401;
export const CLOSE_NOT_FOUND = 4404;

export interface VenueNetwork {
  saved: boolean;
  here: boolean;
}

export type ServerMessage =
  | { type: "kitchen"; orders: Order[]; network: VenueNetwork }
  | { type: "guest"; orders: Order[] };
