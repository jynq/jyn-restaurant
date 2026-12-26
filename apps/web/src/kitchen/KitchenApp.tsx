import { DEMO_ID, dishById, type Order, type OrderStatus, type VenueNetwork } from "@jyn-restaurant/shared";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { changeStatus, errorCode, login, saveNetwork, type ClientErrorCode } from "../api";
import { formatAge, formatTime } from "../format";
import { useI18n } from "../i18n";
import { JynLogo } from "../JynLogo";
import { LanguageToggle } from "../LanguageToggle";
import { connectLive, type Connection } from "../live";
import { ThemeToggle } from "../theme";
import { clearToken, loadToken, saveToken } from "./session";
import { ring, useSoundReady } from "./sound";

export default function KitchenApp({ restaurant }: { restaurant: string }) {
  const [token, setToken] = useState(() => loadToken(restaurant));
  const start = (newToken: string) => {
    saveToken(restaurant, newToken);
    setToken(newToken);
  };
  const logout = () => {
    clearToken(restaurant);
    setToken(null);
  };
  return token ? <Board restaurant={restaurant} token={token} onLogout={logout} /> : <Login restaurant={restaurant} onToken={start} />;
}

function Login({ restaurant, onToken }: { restaurant: string; onToken: (token: string) => void }) {
  const { text } = useI18n();
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  if (DEMO_ID.test(restaurant)) {
    return (
      <main className="message">
        <h1>{text.demoExpired}</h1>
        <p><a href="/" target="_top">{text.kitchen.openNewDemo}</a></p>
      </main>
    );
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    setBusy(true);
    setError(null);
    try {
      onToken((await login(restaurant, password)).token);
    } catch (reason) {
      setError(errorCode(reason));
      setBusy(false);
    }
  };
  return (
    <main className="message">
      <h1>{text.kitchen.loginTitle}</h1>
      <form onSubmit={submit}>
        <label htmlFor="password">{text.kitchen.password}</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
        {error && <p className="error" role="alert">{text.errors[error]}</p>}
        <button className="primary" disabled={busy}>{text.kitchen.login}</button>
      </form>
    </main>
  );
}

const COLUMNS = ["new", "cooking", "ready"] as const;
const NETWORK_ACTION = "network";
const OUTDATED_UNDO_ERRORS: ClientErrorCode[] = ["status_conflict", "order_not_found"];

interface LastChange {
  id: string;
  table: number;
  from: OrderStatus;
  to: OrderStatus;
}

function Board({ restaurant, token, onLogout }: { restaurant: string; token: string; onLogout: () => void }) {
  const { text } = useI18n();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [network, setNetwork] = useState<VenueNetwork | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [lastChange, setLastChange] = useState<LastChange | null>(null);
  const [busyActions, setBusyActions] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const seenOrders = useRef<Set<string> | null>(null);
  const soundReady = useSoundReady();
  const now = useNow();
  useWakeLock();

  useEffect(
    () =>
      connectLive({
        restaurant,
        query: { role: "kitchen", token },
        onConnection: setConnection,
        onMessage: (message) => {
          if (message.type !== "kitchen") return;
          const seen = seenOrders.current;
          if (seen && message.orders.some((order) => order.status === "new" && !seen.has(order.id))) ring();
          seenOrders.current = new Set([...(seen ?? []), ...message.orders.map((order) => order.id)]);
          setOrders(message.orders);
          setNetwork(message.network);
        },
      }),
    [restaurant, token],
  );
  const ended = connection === "unauthorized" || connection === "gone";
  useEffect(() => {
    if (ended) onLogout();
  }, [ended]);

  const run = async (action: string, request: () => Promise<unknown>): Promise<ClientErrorCode | null> => {
    setBusyActions((current) => new Set(current).add(action));
    setError(null);
    try {
      await request();
      return null;
    } catch (reason) {
      const code = errorCode(reason);
      if (code === "kitchen_login_required") onLogout();
      else setError(code);
      return code;
    } finally {
      setBusyActions((current) => new Set([...current].filter((other) => other !== action)));
    }
  };
  const move = async (order: Order, to: OrderStatus) => {
    const from = order.status;
    const failure = await run(order.id, () => changeStatus(restaurant, token, order.id, from, to));
    if (!failure) setLastChange({ id: order.id, table: order.table, from, to });
  };
  const undo = async ({ id, from, to }: LastChange) => {
    const failure = await run(id, () => changeStatus(restaurant, token, id, to, from));
    if (!failure || OUTDATED_UNDO_ERRORS.includes(failure)) setLastChange(null);
  };

  return (
    <div className="kitchen">
      <header className="top">
        <h1>{text.kitchen.title}</h1>
        <JynLogo />
        <div>
          {lastChange && (
            <button type="button" className="ghost" onClick={() => undo(lastChange)} disabled={busyActions.has(lastChange.id)}>
              {text.kitchen.undo(lastChange.table)}
            </button>
          )}
          {!soundReady && <button type="button" className="ghost">{text.kitchen.enableSound}</button>}
          <LanguageToggle />
          <ThemeToggle />
          {!DEMO_ID.test(restaurant) && <button type="button" className="ghost" onClick={onLogout}>{text.kitchen.logout}</button>}
        </div>
      </header>
      {connection !== "open" && <p className="offline" role="status">{text.kitchen.offline}</p>}
      {error && <p className="error bar" role="alert">{text.errors[error]}</p>}
      {network && !network.here && (
        <NetworkBar
          saved={network.saved}
          busy={busyActions.has(NETWORK_ACTION)}
          onSave={() => run(NETWORK_ACTION, () => saveNetwork(restaurant, token))}
        />
      )}
      <main className="columns">
        {COLUMNS.map((status) => {
          const column = text.kitchen.columns[status];
          const columnOrders = orders?.filter((order) => order.status === status) ?? [];
          return (
            <section key={status} aria-label={column.title}>
              <h2>{column.title} ({columnOrders.length})</h2>
              {orders && columnOrders.length === 0 && <p className="empty">{column.empty}</p>}
              {columnOrders.map((order) => (
                <Ticket key={order.id} order={order} now={now} busy={busyActions.has(order.id)} onMove={(to) => move(order, to)} />
              ))}
            </section>
          );
        })}
      </main>
    </div>
  );
}

function NetworkBar({ saved, busy, onSave }: { saved: boolean; busy: boolean; onSave: () => void }) {
  const { text } = useI18n();
  return (
    <div className="network" role="status">
      <p>{saved ? text.kitchen.otherNetwork : text.kitchen.unknownNetwork} {text.kitchen.networkHint}</p>
      <button type="button" onClick={onSave} disabled={busy}>{text.kitchen.saveNetwork}</button>
    </div>
  );
}

function Ticket({ order, now, busy, onMove }: { order: Order; now: number; busy: boolean; onMove: (to: OrderStatus) => void }) {
  const { language, text } = useI18n();
  const isNew = order.status === "new";
  return (
    <article className="ticket" aria-label={text.kitchen.ticket(order.number, order.table)}>
      <header>
        <h3>{text.table(order.table)}</h3>
        <span>{text.kitchen.ticketDetails(order.number, formatTime(order.createdAt, language), formatAge(order.createdAt, now, text))}</span>
      </header>
      {isNew && (order.onSite ? <p className="badge site">{text.kitchen.onSite}</p> : <p className="badge check">{text.kitchen.checkTable}</p>)}
      <ul>
        {order.items.map((item) => <li key={item.id}><b>{item.qty}×</b> {dishById(item.id)?.text[language].name ?? item.name}</li>)}
      </ul>
      {order.note && <p className="note">{text.quoted(order.note)}</p>}
      <div className="actions">
        {isNew && (
          <>
            <button type="button" disabled={busy} onClick={() => onMove("cooking")}>{order.onSite ? text.kitchen.accept : text.kitchen.acceptConfirmed}</button>
            <button type="button" className="reject" disabled={busy} onClick={() => onMove("rejected")}>{text.kitchen.reject}</button>
          </>
        )}
        {order.status === "cooking" && <button type="button" disabled={busy} onClick={() => onMove("ready")}>{text.kitchen.ready}</button>}
        {order.status === "ready" && <button type="button" disabled={busy} onClick={() => onMove("served")}>{text.kitchen.served}</button>}
      </div>
    </article>
  );
}

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function useWakeLock() {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    const acquire = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (stopped) void lock.release();
      } catch {}
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, []);
}
