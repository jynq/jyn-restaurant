import {
  canChangeStatus, CLOSE_NOT_FOUND, CLOSE_UNAUTHORIZED, isUuid, MAIN_RESTAURANT, MAX_WAITING_PER_TABLE,
  type NewOrder, type Order, type OrderItem, type OrderStatus, type ServerMessage,
} from "@jyn-restaurant/shared";
import { Server, type Connection, type ConnectionContext } from "partyserver";
import { networkOf, type Network } from "./network";

const HOUR_MS = 60 * 60 * 1000;
export const DEMO_TTL_MS = 24 * HOUR_MS;
/** Prawdziwy lokal: zamówienia znikają po tygodniu. */
const KEEP_ORDERS_MS = 7 * 24 * HOUR_MS;

/** Nagłówek z rolą ustawia wyłącznie Worker, po sprawdzeniu tokenu. */
export const ROLE_HEADER = "x-restaurant-role";
const KITCHEN = "kitchen";
const guestTag = (guest: string) => `guest:${guest}`;

type Row = {
  id: string; number: number; guest: string; tbl: number; items: string; note: string;
  status: string; on_site: number; created_at: number;
};

const toOrder = (r: Row): Order => ({
  id: r.id, number: r.number, table: r.tbl, items: JSON.parse(r.items) as OrderItem[], note: r.note,
  status: r.status as OrderStatus, onSite: r.on_site === 1, createdAt: r.created_at,
});

export type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };
const NOT_FOUND = { ok: false, status: 404, error: "To demo już wygasło. Otwórz stronę główną, żeby zacząć nowe." } as const;

/** Jeden Durable Object = jeden lokal. Tylko on zmienia stan zamówień; telefony i kuchnia dostają gotowy stan. */
export class Restauracja extends Server<Cloudflare.Env> {
  static options = { hibernate: true };

  private get db() {
    return this.ctx.storage.sql;
  }

  onStart() {
    // Odpowiedź na „ping” nie budzi uśpionego obiektu, więc otwarty ekran kuchni nic nie kosztuje.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  private createTables() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, number INTEGER NOT NULL, guest TEXT NOT NULL, tbl INTEGER NOT NULL,
        items TEXT NOT NULL, note TEXT NOT NULL, status TEXT NOT NULL, on_site INTEGER NOT NULL, created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS orders_guest ON orders (guest);
      CREATE INDEX IF NOT EXISTS orders_status ON orders (status);
    `);
  }

  /** Główny lokal istnieje zawsze; demo dopiero po utworzeniu i tylko do wygaśnięcia. */
  private exists(): boolean {
    if (this.name === MAIN_RESTAURANT) {
      this.createTables();
      return true;
    }
    return this.db.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").toArray().length > 0;
  }

  private get isDemo() {
    return this.name !== MAIN_RESTAURANT;
  }

  private meta(key: string): string | undefined {
    return this.db.exec<{ value: string }>("SELECT value FROM meta WHERE key = ?", key).toArray()[0]?.value;
  }

  private setMeta(key: string, value: string) {
    this.db.exec("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, value);
  }

  private isVenueNetwork(net: Network | null): boolean {
    return net !== null && this.meta(`network:${net.family}`) === net.key;
  }

  /** RPC: zakłada demo. Siecią lokalu jest od razu sieć osoby, która je otworzyła. */
  async createDemo(ip: string | null): Promise<void> {
    this.createTables();
    const net = networkOf(ip);
    if (net) this.setMeta(`network:${net.family}`, net.key);
    await this.ctx.storage.setAlarm(Date.now() + DEMO_TTL_MS);
  }

  async available(): Promise<boolean> {
    return this.exists();
  }

  /**
   * RPC: nowe zamówienie. Powtórka z tym samym id (podwójne dotknięcie, zerwana sieć) zwraca to samo zamówienie.
   * `simulated` działa tylko w demo, żeby pokazać oba oznaczenia bez sieci restauracji.
   */
  async placeOrder(input: NewOrder, ip: string | null, simulated?: boolean): Promise<Result<{ order: Order }>> {
    if (!this.exists()) return NOT_FOUND;
    const existing = this.row(input.id);
    if (existing) {
      return existing.guest === input.guest
        ? { ok: true, order: toOrder(existing) }
        : { ok: false, status: 409, error: "Nieprawidłowe zamówienie. Odśwież stronę." };
    }

    const onSite = this.isDemo && simulated !== undefined ? simulated : this.isVenueNetwork(networkOf(ip));
    // Osobno dla obu oznaczeń: zamówienia z domu nie mogą zablokować gościa, który siedzi przy stoliku.
    const waiting = this.db.exec<{ n: number }>(
      "SELECT COUNT(*) AS n FROM orders WHERE status = 'new' AND tbl = ? AND on_site = ?", input.table, onSite ? 1 : 0,
    ).one().n;
    if (waiting >= MAX_WAITING_PER_TABLE) {
      return { ok: false, status: 429, error: "Kilka zamówień z tego stolika czeka już na obsługę. Spróbuj za chwilę." };
    }

    const number = Number(this.meta("last-number") ?? 0) + 1;
    this.setMeta("last-number", String(number));
    // Adresu IP gościa nie zapisujemy, zostaje sama odpowiedź tak/nie.
    this.db.exec(
      "INSERT INTO orders (id, number, guest, tbl, items, note, status, on_site, created_at) VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?)",
      input.id, number, input.guest, input.table, JSON.stringify(input.items), input.note, onSite ? 1 : 0, Date.now(),
    );
    if (!this.isDemo && (await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + 24 * HOUR_MS);
    }
    this.publish(input.guest);
    return { ok: true, order: toOrder(this.row(input.id)!) };
  }

  /** RPC: zmiana stanu z kuchni. `from` chroni przed dwoma ekranami klikającymi to samo naraz. */
  async changeStatus(id: string, from: OrderStatus, to: OrderStatus): Promise<Result> {
    if (!this.exists()) return NOT_FOUND;
    const row = this.row(id);
    if (!row) return { ok: false, status: 404, error: "Nie ma takiego zamówienia." };
    if (row.status !== from) return { ok: false, status: 409, error: "Ktoś już zmienił to zamówienie." };
    if (!canChangeStatus(from, to)) return { ok: false, status: 400, error: "Tej zmiany nie da się zrobić." };
    this.db.exec("UPDATE orders SET status = ? WHERE id = ?", to, id);
    this.publish(row.guest);
    return { ok: true };
  }

  /** RPC: zapisuje sieć, w której jest teraz ekran kuchni, jako sieć lokalu. */
  async saveNetwork(ip: string | null): Promise<Result> {
    if (!this.exists()) return NOT_FOUND;
    const net = networkOf(ip);
    if (!net) return { ok: false, status: 400, error: "Nie udało się rozpoznać sieci." };
    this.setMeta(`network:${net.family}`, net.key);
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
      for (const c of this.getConnections()) c.close(CLOSE_NOT_FOUND, "expired");
      await this.ctx.storage.deleteAll();
      return;
    }
    this.createTables();
    this.db.exec("DELETE FROM orders WHERE created_at < ?", Date.now() - KEEP_ORDERS_MS);
    if (this.db.exec("SELECT 1 FROM orders LIMIT 1").toArray().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + 24 * HOUR_MS);
    }
  }

  private row(id: string): Row | undefined {
    return this.db.exec<Row>("SELECT * FROM orders WHERE id = ?", id).toArray()[0];
  }

  /** Rozsyła nowy stan do kuchni i do telefonu gościa, którego dotyczy zmiana. */
  private publish(guest?: string) {
    for (const c of this.getConnections<{ network: Network | null }>(KITCHEN)) this.sendKitchen(c);
    if (guest) for (const c of this.getConnections(guestTag(guest))) this.sendGuest(c, guest);
  }

  private sendKitchen(connection: Connection<{ network: Network | null }>) {
    const orders = this.db
      .exec<Row>("SELECT * FROM orders WHERE status IN ('new', 'cooking', 'ready') ORDER BY created_at, number")
      .toArray().map(toOrder);
    const network = {
      saved: Boolean(this.meta("network:v4") ?? this.meta("network:v6")),
      here: this.isVenueNetwork(connection.state?.network ?? null),
    };
    connection.send(JSON.stringify({ type: "kitchen", orders, network } satisfies ServerMessage));
  }

  private sendGuest(connection: Connection, guest: string) {
    const orders = this.db
      .exec<Row>("SELECT * FROM orders WHERE guest = ? AND created_at > ? ORDER BY created_at DESC LIMIT 20", guest, Date.now() - 12 * HOUR_MS)
      .toArray().map(toOrder);
    connection.send(JSON.stringify({ type: "guest", orders } satisfies ServerMessage));
  }
}
