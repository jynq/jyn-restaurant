import { CLOSE_NOT_FOUND, CLOSE_UNAUTHORIZED, type ServerMessage } from "@jyn-restaurant/shared";
import PartySocket from "partysocket";

export type Connection = "connecting" | "open" | "unauthorized" | "gone";

interface Options {
  restaurant: string;
  query: Record<string, string>;
  onMessage: (m: ServerMessage) => void;
  onConnection: (c: Connection) => void;
}

const PING_MS = 20_000;

/** Połączenie na żywo. Zwraca funkcję, która je kończy. */
export function connectLive({ restaurant, query, onMessage, onConnection }: Options): () => void {
  const socket = new PartySocket({ host: location.host, party: "restauracja", room: restaurant, query });
  let lastSeen = Date.now();
  let hiddenAt = 0;

  socket.addEventListener("open", () => {
    lastSeen = Date.now();
  });
  socket.addEventListener("message", (e: MessageEvent) => {
    lastSeen = Date.now();
    if (e.data === "pong") return;
    onConnection("open"); // dopiero stan z serwera znaczy, że nas wpuszczono
    onMessage(JSON.parse(e.data as string) as ServerMessage);
  });
  socket.addEventListener("close", (e) => {
    if (e.code === CLOSE_UNAUTHORIZED || e.code === CLOSE_NOT_FOUND) {
      stop();
      onConnection(e.code === CLOSE_NOT_FOUND ? "gone" : "unauthorized");
    } else {
      onConnection("connecting");
    }
  });

  const reconnect = () => {
    lastSeen = Date.now();
    onConnection("connecting");
    socket.reconnect();
  };
  // Wi-Fi potrafi zniknąć bez zdarzenia „close”, dlatego pytamy serwer, czy jeszcze nas słyszy.
  const timer = setInterval(() => {
    if (Date.now() - lastSeen > PING_MS * 2.5) reconnect();
    else if (socket.readyState === WebSocket.OPEN) socket.send("ping");
  }, PING_MS);
  // iPhone zrywa połączenie po zablokowaniu ekranu i nie mówi o tym stronie.
  const onVisibility = () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 5000) reconnect();
  };
  document.addEventListener("visibilitychange", onVisibility);
  addEventListener("online", reconnect);
  const offline = () => onConnection("connecting");
  addEventListener("offline", offline);

  function stop() {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisibility);
    removeEventListener("online", reconnect);
    removeEventListener("offline", offline);
    socket.close();
  }
  return stop;
}
