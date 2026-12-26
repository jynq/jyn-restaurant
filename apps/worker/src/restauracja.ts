import {
  canChangeStatus, CLOSE_NOT_FOUND, CLOSE_UNAUTHORIZED, isUuid, MAIN_RESTAURANT, MAX_WAITING_PER_TABLE,
  type ErrorCode, type NewOrder, type Order, type OrderItem, type OrderStatus, type ServerMessage,
} from "@jyn-restaurant/shared";
import { Server, type Connection, type ConnectionContext } from "partyserver";
import { networkOf, type Network } from "./network";

const HOUR_MS = 60 * 60 * 1000;
export const DEMO_LIFETIME_MS = 24 * HOUR_MS;
const KEEP_ORDERS_MS = 7 * 24 * HOUR_MS;

// Set only by the Worker after verifying the token; never trust it from the client.
export const ROLE_HEADER = "x-restaurant-role";
const KITCHEN = "kitchen";
const guestTag = (guest: string) => `guest:${guest}`;

type Row = {
  id: string; number: number; guest: string; tbl: number; items: string; note: string;
  status: string; on_site: number; created_at: number;
};

const toOrder = (row: Row): Order => ({
  id: row.id, number: row.number, table: row.tbl, items: JSON.parse(row.items) as OrderItem[], note: row.note,
  status: row.status as OrderStatus, onSite: row.on_site === 1, createdAt: row.created_at,
});

export type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: ErrorCode };
const NOT_FOUND = { ok: false, status: 404, error: "demo_expired" } as const;

export class Restauracja extends Server<Cloudflare.Env> {
  static options = { hibernate: true };

  private get database() {
    return this.ctx.storage.sql;
  }

  onStart() {
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  private createTables() {
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, number INTEGER NOT NULL, guest TEXT NOT NULL, tbl INTEGER NOT NULL,
        items TEXT NOT NULL, note TEXT NOT NULL, status TEXT NOT NULL, on_site INTEGER NOT NULL, created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS orders_guest ON orders (guest);
      CREATE INDEX IF NOT EXISTS orders_status ON orders (status);
    `);
  }

  private exists(): boolean {
    if (this.name === MAIN_RESTAURANT) {
      this.createTables();
      return true;
    }
    return this.database.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").toArray().length > 0;
  }

  private get isDemo() {
    return this.name !== MAIN_RESTAURANT;
  }

  private meta(key: string): string | undefined {
    return this.database.exec<{ value: string }>("SELECT value FROM meta WHERE key = ?", key).toArray()[0]?.value;
  }

  private setMeta(key: string, value: string) {
    this.database.exec("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, value);
  }

  private isVenueNetwork(network: Network | null): boolean {
    return network !== null && this.meta(`network:${network.family}`) === network.key;
  }

  async createDemo(address: string | null): Promise<void> {
    this.createTables();
    const network = networkOf(address);
    if (network) this.setMeta(`network:${network.family}`, network.key);
    await this.ctx.storage.setAlarm(Date.now() + DEMO_LIFETIME_MS);
  }

  async available(): Promise<boolean> {
    return this.exists();
  }

  async placeOrder(input: NewOrder, address: string | null, simulated?: boolean): Promise<Result<{ order: Order }>> {
    if (!this.exists()) return NOT_FOUND;
    const existing = this.row(input.id);
    if (existing) {
      return existing.guest === input.guest
        ? { ok: true, order: toOrder(existing) }
        : { ok: false, status: 409, error: "invalid_order" };
    }

    const onSite = this.isDemo && simulated !== undefined ? simulated : this.isVenueNetwork(networkOf(address));
    const waiting = this.database.exec<{ total: number }>(
      "SELECT COUNT(*) AS total FROM orders WHERE status = 'new' AND tbl = ? AND on_site = ?", input.table, onSite ? 1 : 0,
    ).one().total;
    if (waiting >= MAX_WAITING_PER_TABLE) {
      return { ok: false, status: 429, error: "table_queue_full" };
    }

    const number = Number(this.meta("last-number") ?? 0) + 1;
    this.setMeta("last-number", String(number));
    this.database.exec(
      "INSERT INTO orders (id, number, guest, tbl, items, note, status, on_site, created_at) VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?)",
      input.id, number, input.guest, input.table, JSON.stringify(input.items), input.note, onSite ? 1 : 0, Date.now(),
    );
    if (!this.isDemo && (await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + 24 * HOUR_MS);
    }
    this.publish(input.guest);
    return { ok: true, order: toOrder(this.row(input.id)!) };
  }

  async changeStatus(id: string, from: OrderStatus, to: OrderStatus): Promise<Result> {
    if (!this.exists()) return NOT_FOUND;
    const row = this.row(id);
    if (!row) return { ok: false, status: 404, error: "order_not_found" };
    if (row.status !== from) return { ok: false, status: 409, error: "status_conflict" };
    if (!canChangeStatus(from, to)) return { ok: false, status: 400, error: "status_not_allowed" };
    this.database.exec("UPDATE orders SET status = ? WHERE id = ?", to, id);
    this.publish(row.guest);
    return { ok: true };
  }

  async saveNetwork(address: string | null): Promise<Result> {
    if (!this.exists()) return NOT_FOUND;
    const network = networkOf(address);
    if (!network) return { ok: false, status: 400, error: "network_unknown" };
    this.setMeta(`network:${network.family}`, network.key);
    this.publish();
    return { ok: true };
  }

  getConnectionTags(_connection: Connection, { request }: ConnectionContext): string[] {
    if (request.headers.get(ROLE_HEADER) === KITCHEN) return [KITCHEN];
    const guest = new URL(request.url).searchParams.get("guest");
    return isUuid(guest) ? [guestTag(guest)] : [];
  }

  onConnect(connection: Connection<{ network: Network | null }>, { request }: ConnectionContext) {
    if (!this.exists()) return connection.close(CLOSE_NOT_FOUND, "not found");
    const role = request.headers.get(ROLE_HEADER);
    if (role === KITCHEN) {
      connection.setState({ network: networkOf(request.headers.get("cf-connecting-ip")) });
      return this.sendKitchen(connection);
    }
    const guest = new URL(request.url).searchParams.get("guest");
    if (role !== "guest" || !isUuid(guest)) return connection.close(CLOSE_UNAUTHORIZED, "unauthorized");
    this.sendGuest(connection, guest);
  }

  async onAlarm() {
    if (this.isDemo) {
      for (const connection of this.getConnections()) connection.close(CLOSE_NOT_FOUND, "expired");
      await this.ctx.storage.deleteAll();
      return;
    }
    this.createTables();
    this.database.exec("DELETE FROM orders WHERE created_at < ?", Date.now() - KEEP_ORDERS_MS);
    if (this.database.exec("SELECT 1 FROM orders LIMIT 1").toArray().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + 24 * HOUR_MS);
    }
  }

  private row(id: string): Row | undefined {
    return this.database.exec<Row>("SELECT * FROM orders WHERE id = ?", id).toArray()[0];
  }

  private publish(guest?: string) {
    for (const connection of this.getConnections<{ network: Network | null }>(KITCHEN)) this.sendKitchen(connection);
    if (guest) for (const connection of this.getConnections(guestTag(guest))) this.sendGuest(connection, guest);
  }

  private sendKitchen(connection: Connection<{ network: Network | null }>) {
    const orders = this.database
      .exec<Row>("SELECT * FROM orders WHERE status IN ('new', 'cooking', 'ready') ORDER BY created_at, number")
      .toArray().map(toOrder);
    const network = {
      saved: Boolean(this.meta("network:v4") ?? this.meta("network:v6")),
      here: this.isVenueNetwork(connection.state?.network ?? null),
    };
    connection.send(JSON.stringify({ type: "kitchen", orders, network } satisfies ServerMessage));
  }

  private sendGuest(connection: Connection, guest: string) {
    const orders = this.database
      .exec<Row>("SELECT * FROM orders WHERE guest = ? AND created_at > ? ORDER BY created_at DESC LIMIT 20", guest, Date.now() - 12 * HOUR_MS)
      .toArray().map(toOrder);
    connection.send(JSON.stringify({ type: "guest", orders } satisfies ServerMessage));
  }
}
