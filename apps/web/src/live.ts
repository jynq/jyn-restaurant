import { CLOSE_NOT_FOUND, CLOSE_UNAUTHORIZED, type ServerMessage } from "@jyn-restaurant/shared";
import PartySocket from "partysocket";

export type Connection = "connecting" | "open" | "unauthorized" | "gone";

interface Options {
  restaurant: string;
  query: Record<string, string>;
  onMessage: (message: ServerMessage) => void;
  onConnection: (connection: Connection) => void;
}

const PING_MS = 20_000;

export function connectLive({ restaurant, query, onMessage, onConnection }: Options): () => void {
  const socket = new PartySocket({ host: location.host, party: "restauracja", room: restaurant, query });
  let lastSeen = Date.now();
  let hiddenAt = 0;
  let stopped = false;

  socket.addEventListener("open", () => {
    lastSeen = Date.now();
  });
  socket.addEventListener("message", (event: MessageEvent) => {
    if (stopped) return;
    lastSeen = Date.now();
    if (event.data === "pong") return;
    onConnection("open");
    onMessage(JSON.parse(event.data as string) as ServerMessage);
  });
  socket.addEventListener("close", (event) => {
    if (stopped) return;
    if (event.code === CLOSE_UNAUTHORIZED || event.code === CLOSE_NOT_FOUND) {
      stop();
      onConnection(event.code === CLOSE_NOT_FOUND ? "gone" : "unauthorized");
    } else {
      onConnection("connecting");
    }
  });

  const reconnect = () => {
    lastSeen = Date.now();
    onConnection("connecting");
    socket.reconnect();
  };
  const timer = setInterval(() => {
    if (Date.now() - lastSeen > PING_MS * 2.5) reconnect();
    else if (socket.readyState === WebSocket.OPEN) socket.send("ping");
  }, PING_MS);
  // iOS drops the socket when the screen locks without firing "close".
  const onVisibilityChange = () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 5000) reconnect();
  };
  const onOffline = () => onConnection("connecting");
  document.addEventListener("visibilitychange", onVisibilityChange);
  addEventListener("online", reconnect);
  addEventListener("offline", onOffline);

  function stop() {
    stopped = true;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    removeEventListener("online", reconnect);
    removeEventListener("offline", onOffline);
    socket.close();
  }
  return stop;
}
