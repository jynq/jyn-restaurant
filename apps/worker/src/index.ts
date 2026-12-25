import { DEMO_ID, isRestaurantId, isUuid, MAIN_RESTAURANT, ORDER_STATUSES, parseNewOrder, type OrderStatus } from "@jyn-restaurant/shared";
import { getServerByName, routePartykitRequest } from "partyserver";
import { samePassword, signToken, verifyToken } from "./auth";
import { DEMO_TTL_MS, ROLE_HEADER, Restauracja, type Result } from "./restauracja";

export { Restauracja };

declare global {
  namespace Cloudflare {
    interface Env {
      Restauracja: DurableObjectNamespace<Restauracja>;
      /** Sekret do podpisu tokenów kuchni. */
      TOKEN_SECRET?: string;
      /** Hasło do ekranu kuchni głównego lokalu. Bez niego działa samo demo. */
      KITCHEN_PASSWORD?: string;
      AUTH_LIMITER: RateLimit;
      ORDER_LIMITER: RateLimit;
    }
  }
}

const KITCHEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TOO_MANY = "Za dużo prób. Odczekaj minutę i spróbuj ponownie.";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const reply = (r: Result, okStatus = 200) => (r.ok ? json(r, okStatus) : json({ error: r.error }, r.status));

async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const clientIp = (request: Request) => request.headers.get("cf-connecting-ip");
const limited = async (limiter: RateLimit, request: Request, scope: string) =>
  !(await limiter.limit({ key: `${scope}:${clientIp(request) ?? "local"}` })).success;

function demoId(): string {
  const abc = "abcdefghijklmnopqrstuvwxyz012345"; // 32 znaki, więc `& 31` losuje równomiernie
  return "demo-" + Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => abc[b & 31]).join("");
}

async function handleApi(request: Request, env: Cloudflare.Env, url: URL, secret: string): Promise<Response> {
  const [, scope, restaurant, action, orderId, sub] = url.pathname.split("/").filter(Boolean);
  const post = request.method === "POST";

  // POST /api/demo: osobny lokal dla każdego, kto otworzy demo
  if (scope === "demo" && !restaurant && post) {
    if (await limited(env.AUTH_LIMITER, request, "demo")) return json({ error: TOO_MANY }, 429);
    const id = demoId();
    await (await getServerByName(env.Restauracja, id)).createDemo(clientIp(request));
    return json({ restaurant: id, token: await signToken(secret, id, DEMO_TTL_MS) }, 201);
  }

  if (scope !== "restaurants" || !restaurant || !isRestaurantId(restaurant)) return json({ error: "Nie ma takiego adresu." }, 404);

  // POST /api/restaurants/:id/login { password }: token do ekranu kuchni
  if (action === "login" && post) {
    if (await limited(env.AUTH_LIMITER, request, "login")) return json({ error: TOO_MANY }, 429);
    if (restaurant !== MAIN_RESTAURANT) return json({ error: "Kuchnię demo otwiera strona główna." }, 400);
    if (!env.KITCHEN_PASSWORD) return json({ error: "Kuchnia nie ma jeszcze ustawionego hasła (KITCHEN_PASSWORD)." }, 503);
    const { password } = await readJson(request);
    if (typeof password !== "string" || !(await samePassword(password, env.KITCHEN_PASSWORD))) return json({ error: "Złe hasło." }, 401);
    return json({ token: await signToken(secret, restaurant, KITCHEN_TTL_MS) });
  }

  // GET /api/restaurants/:id: czy lokal (demo) jeszcze istnieje
  if (!action && request.method === "GET") {
    return (await (await getServerByName(env.Restauracja, restaurant)).available()) ? json({ ok: true }) : json({ error: "To demo już wygasło." }, 404);
  }

  // POST /api/restaurants/:id/orders: zamówienie z telefonu, bez logowania
  if (action === "orders" && !orderId && post) {
    if (await limited(env.ORDER_LIMITER, request, "order")) return json({ error: TOO_MANY }, 429);
    const body = await readJson(request);
    const parsed = parseNewOrder(body);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const simulated = DEMO_ID.test(restaurant) && typeof body.simulateOnSite === "boolean" ? body.simulateOnSite : undefined;
    const stub = await getServerByName(env.Restauracja, restaurant);
    return reply(await stub.placeOrder(parsed.order, clientIp(request), simulated), 201);
  }

  // Dalej tylko kuchnia
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!(await verifyToken(secret, token, restaurant))) return json({ error: "Zaloguj się do kuchni." }, 401);

  // POST /api/restaurants/:id/orders/:orderId/status { from, to }
  if (action === "orders" && isUuid(orderId) && sub === "status" && post) {
    const { from, to } = await readJson(request);
    const known = (s: unknown): s is OrderStatus => (ORDER_STATUSES as readonly unknown[]).includes(s);
    if (!known(from) || !known(to)) return json({ error: "Nieznany stan zamówienia." }, 400);
    return reply(await (await getServerByName(env.Restauracja, restaurant)).changeStatus(orderId, from, to));
  }

  // POST /api/restaurants/:id/network: „ten ekran jest teraz w sieci lokalu”
  if (action === "network" && post) {
    return reply(await (await getServerByName(env.Restauracja, restaurant)).saveNetwork(clientIp(request)));
  }

  return json({ error: "Nie ma takiego adresu." }, 404);
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") return new Response("ok");

    const secret = env.TOKEN_SECRET;
    if (!secret) {
      return json({ error: "Brak TOKEN_SECRET: dodaj go do apps/worker/.dev.vars albo przez `wrangler secret put TOKEN_SECRET`." }, 500);
    }
    if (url.pathname.startsWith("/api/")) return handleApi(request, env, url, secret);

    // /parties/restauracja/:id. Rolę wpisuje Worker, więc nagłówek od klienta zawsze przepada.
    // Zły token przepuszczamy z rolą „denied”: obiekt zamknie połączenie czytelnym kodem zamiast błędu bez powodu.
    const guard = async (req: Request, lobby: { name: string }) => {
      if (!isRestaurantId(lobby.name)) return new Response("Not Found", { status: 404 });
      const params = new URL(req.url).searchParams;
      const wantsKitchen = params.get("role") === "kitchen";
      const role = !wantsKitchen ? "guest" : (await verifyToken(secret, params.get("token"), lobby.name)) ? "kitchen" : "denied";
      const headers = new Headers(req.headers);
      headers.set(ROLE_HEADER, role);
      return new Request(req, { headers });
    };
    return (
      (await routePartykitRequest(request, env, {
        onBeforeConnect: guard,
        onBeforeRequest: () => new Response("Not Found", { status: 404 }),
      })) ?? new Response("Not Found", { status: 404 })
    );
  },
} satisfies ExportedHandler<Cloudflare.Env>;
