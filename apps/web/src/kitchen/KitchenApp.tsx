import { DEMO_ID, type Order, type OrderStatus, type VenueNetwork } from "@jyn-restaurant/shared";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { changeStatus, login, saveNetwork } from "../api";
import { ago, clock } from "../format";
import { connectLive, type Connection } from "../live";
import { ThemeToggle } from "../theme";
import { clearToken, loadToken, saveToken } from "./session";
import { ring, useSoundReady } from "./sound";

export default function KitchenApp({ restaurant }: { restaurant: string }) {
  const [token, setToken] = useState(() => loadToken(restaurant));
  if (!token) {
    return <Login restaurant={restaurant} onToken={(t) => { saveToken(restaurant, t); setToken(t); }} />;
  }
  return <Board restaurant={restaurant} token={token} onLogout={() => { clearToken(restaurant); setToken(null); }} />;
}

function Login({ restaurant, onToken }: { restaurant: string; onToken: (token: string) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (DEMO_ID.test(restaurant)) {
    return <main className="message"><h1>To demo już wygasło</h1><p><a href="/" target="_top">Otwórz nowe demo</a></p></main>;
  }
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    setBusy(true);
    setError("");
    try {
      onToken((await login(restaurant, password)).token);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <main className="message">
      <h1>Ekran kuchni</h1>
      <form onSubmit={submit}>
        <label htmlFor="password">Hasło</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>Zaloguj</button>
      </form>
    </main>
  );
}

const COLUMNS: { status: OrderStatus; title: string; empty: string }[] = [
  { status: "new", title: "Nowe", empty: "Nowe zamówienia pojawią się tutaj." },
  { status: "cooking", title: "W kuchni", empty: "Nic się nie gotuje." },
  { status: "ready", title: "Do wydania", empty: "Nic nie czeka na wydanie." },
];

interface LastChange {
  id: string;
  label: string;
  from: OrderStatus;
  to: OrderStatus;
}

function Board({ restaurant, token, onLogout }: { restaurant: string; token: string; onLogout: () => void }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [network, setNetwork] = useState<VenueNetwork | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [last, setLast] = useState<LastChange | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const seen = useRef<Set<string> | null>(null);
  const soundReady = useSoundReady();
  const now = useNow();
  useWakeLock();

  useEffect(
    () =>
      connectLive({
        restaurant,
        query: { role: "kitchen", token },
        onConnection: setConnection,
        onMessage: (m) => {
          if (m.type !== "kitchen") return;
          const fresh = m.orders.filter((o) => o.status === "new" && seen.current && !seen.current.has(o.id));
          if (fresh.length > 0) ring();
          seen.current = new Set([...(seen.current ?? []), ...m.orders.map((o) => o.id)]);
          setOrders(m.orders);
          setNetwork(m.network);
        },
      }),
    [restaurant, token],
  );
  const ended = connection === "unauthorized" || connection === "gone";
  useEffect(() => {
    if (ended) onLogout();
  }, [ended]);

  const run = async (key: string, action: () => Promise<unknown>) => {
    setBusy(key);
    setError("");
    try {
      await action();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(null);
    }
  };
  const move = async (order: Order, to: OrderStatus) => {
    const from = order.status;
    if (await run(order.id, () => changeStatus(restaurant, token, order.id, from, to))) {
      setLast({ id: order.id, label: `stolik ${order.table}`, from, to });
    }
  };
  const undo = async () => {
    if (last && (await run(last.id, () => changeStatus(restaurant, token, last.id, last.to, last.from)))) setLast(null);
  };

  return (
    <div className="kitchen">
      <header className="top">
        <h1>Kuchnia</h1>
        <div>
          {last && <button type="button" className="ghost" onClick={undo} disabled={busy !== null}>Cofnij: {last.label}</button>}
          {!soundReady && <button type="button" className="ghost">Włącz dźwięk</button>}
          <ThemeToggle className="ghost" />
          {!DEMO_ID.test(restaurant) && <button type="button" className="ghost" onClick={onLogout}>Wyloguj</button>}
        </div>
      </header>
      {connection !== "open" && <p className="offline" role="status">Brak połączenia, łączymy się ponownie. Nowe zamówienia mogą się nie pokazać.</p>}
      {error && <p className="error bar" role="alert">{error}</p>}
      {network && !network.here && (
        <NetworkBar saved={network.saved} busy={busy !== null} onSave={() => run("network", () => saveNetwork(restaurant, token))} />
      )}
      <main className="columns">
        {COLUMNS.map((c) => {
          const list = orders?.filter((o) => o.status === c.status) ?? [];
          return (
            <section key={c.status} aria-label={c.title}>
              <h2>{c.title} ({list.length})</h2>
              {orders && list.length === 0 && <p className="empty">{c.empty}</p>}
              {list.map((o) => <Ticket key={o.id} order={o} now={now} busy={busy === o.id} onMove={(to) => move(o, to)} />)}
            </section>
          );
        })}
      </main>
    </div>
  );
}

function NetworkBar({ saved, busy, onSave }: { saved: boolean; busy: boolean; onSave: () => void }) {
  return (
    <div className="network" role="status">
      <p>
        {saved
          ? "Ten ekran jest w innej sieci niż zapisana. Jeśli lokal zmienił internet, zapisz ją jeszcze raz."
          : "Nie znamy jeszcze sieci lokalu, więc każde zamówienie dostaje „sprawdź stolik”."}{" "}
        Klikaj tylko wtedy, gdy to urządzenie jest w Wi-Fi lokalu.
      </p>
      <button type="button" onClick={onSave} disabled={busy}>Zapisz tę sieć jako lokal</button>
    </div>
  );
}

function Ticket({ order, now, busy, onMove }: { order: Order; now: number; busy: boolean; onMove: (to: OrderStatus) => void }) {
  const isNew = order.status === "new";
  return (
    <article className="ticket" aria-label={`Zamówienie nr ${order.number}, stolik ${order.table}`}>
      <header>
        <h3>Stolik {order.table}</h3>
        <span>nr {order.number}, {clock(order.createdAt)}, {ago(order.createdAt, now)}</span>
      </header>
      {isNew && (order.onSite ? <p className="badge site">Z lokalu</p> : <p className="badge check">Sprawdź stolik</p>)}
      <ul>
        {order.items.map((i) => <li key={i.id}><b>{i.qty}×</b> {i.name}</li>)}
      </ul>
      {order.note && <p className="note">„{order.note}”</p>}
      <div className="actions">
        {isNew && (
          <>
            <button type="button" disabled={busy} onClick={() => onMove("cooking")}>{order.onSite ? "Przyjmij" : "Goście są, przyjmij"}</button>
            <button type="button" className="reject" disabled={busy} onClick={() => onMove("rejected")}>Odrzuć</button>
          </>
        )}
        {order.status === "cooking" && <button type="button" disabled={busy} onClick={() => onMove("ready")}>Gotowe</button>}
        {order.status === "ready" && <button type="button" disabled={busy} onClick={() => onMove("served")}>Wydane</button>}
      </div>
    </article>
  );
}

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** Ekran kuchni nie gaśnie. Blokada znika po ukryciu karty, więc bierzemy ją ponownie po powrocie. */
function useWakeLock() {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    const take = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (stopped) void lock.release();
      } catch {
        // np. tryb oszczędzania baterii; ekran zgaśnie według ustawień urządzenia
      }
    };
    void take();
    document.addEventListener("visibilitychange", take);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, []);
}
