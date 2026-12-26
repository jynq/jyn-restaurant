import { DEMO_ID, isRestaurantId, isUuid, MAIN_RESTAURANT, ORDER_STATUSES, parseNewOrder, type ErrorCode, type OrderStatus } from "@jyn-restaurant/shared";
import { getServerByName, routePartykitRequest } from "partyserver";
import { samePassword, signToken, verifyToken } from "./auth";
import { rateLimitKey } from "./network";
import { DEMO_LIFETIME_MS, ROLE_HEADER, Restauracja, type Result } from "./restauracja";

export { Restauracja };

declare global {
  namespace Cloudflare {
    interface Env {
      Restauracja: DurableObjectNamespace<Restauracja>;
      TOKEN_SECRET?: string;
      KITCHEN_PASSWORD?: string;
      AUTH_LIMITER: RateLimit;
      ORDER_LIMITER: RateLimit;
    }
  }
}

const KITCHEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const fail = (error: ErrorCode, status: number) => json({ error }, status);
const reply = (result: Result, okStatus = 200) => (result.ok ? json(result, okStatus) : fail(result.error, result.status));

async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const clientAddress = (request: Request) => request.headers.get("cf-connecting-ip");
const limited = async (limiter: RateLimit, request: Request, scope: string) =>
  !(await limiter.limit({ key: rateLimitKey(scope, clientAddress(request)) })).success;

function demoId(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz012345";
  return "demo-" + Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => alphabet[byte % alphabet.length]).join("");
}

async function handleApi(request: Request, env: Cloudflare.Env, url: URL, secret: string): Promise<Response> {
  const [, scope, restaurant, action, orderId, subaction] = url.pathname.split("/").filter(Boolean);
  const isPost = request.method === "POST";

  if (scope === "demo" && !restaurant && isPost) {
    if (await limited(env.AUTH_LIMITER, request, "demo")) return fail("too_many_attempts", 429);
    const id = demoId();
    await (await getServerByName(env.Restauracja, id)).createDemo(clientAddress(request));
    return json({ restaurant: id, token: await signToken(secret, id, DEMO_LIFETIME_MS) }, 201);
  }

  if (scope !== "restaurants" || !restaurant || !isRestaurantId(restaurant)) return fail("not_found", 404);

  if (action === "login" && isPost) {
    if (await limited(env.AUTH_LIMITER, request, "login")) return fail("too_many_attempts", 429);
    if (restaurant !== MAIN_RESTAURANT) return fail("demo_login", 400);
    if (!env.KITCHEN_PASSWORD) return fail("kitchen_password_missing", 503);
    const { password } = await readJson(request);
    if (typeof password !== "string" || !(await samePassword(password, env.KITCHEN_PASSWORD))) return fail("wrong_password", 401);
    return json({ token: await signToken(secret, restaurant, KITCHEN_LIFETIME_MS) });
  }

  if (!action && request.method === "GET") {
    return (await (await getServerByName(env.Restauracja, restaurant)).available()) ? json({ ok: true }) : fail("demo_expired", 404);
  }

  if (action === "orders" && !orderId && isPost) {
    if (await limited(env.ORDER_LIMITER, request, "order")) return fail("too_many_attempts", 429);
    const body = await readJson(request);
    const parsed = parseNewOrder(body);
    if (!parsed.ok) return fail(parsed.error, 400);
    const simulated = DEMO_ID.test(restaurant) && typeof body.simulateOnSite === "boolean" ? body.simulateOnSite : undefined;
    const stub = await getServerByName(env.Restauracja, restaurant);
    return reply(await stub.placeOrder(parsed.order, clientAddress(request), simulated), 201);
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!(await verifyToken(secret, token, restaurant))) return fail("kitchen_login_required", 401);

  if (action === "orders" && isUuid(orderId) && subaction === "status" && isPost) {
    const { from, to } = await readJson(request);
    const isStatus = (value: unknown): value is OrderStatus => (ORDER_STATUSES as readonly unknown[]).includes(value);
    if (!isStatus(from) || !isStatus(to)) return fail("unknown_status", 400);
    return reply(await (await getServerByName(env.Restauracja, restaurant)).changeStatus(orderId, from, to));
  }

  if (action === "network" && isPost) {
    return reply(await (await getServerByName(env.Restauracja, restaurant)).saveNetwork(clientAddress(request)));
  }

  return fail("not_found", 404);
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") return new Response("ok");

    const secret = env.TOKEN_SECRET;
    if (!secret) return fail("server_not_configured", 500);
    if (url.pathname.startsWith("/api/")) return handleApi(request, env, url, secret);

    const authorizeConnection = async (connectionRequest: Request, lobby: { name: string }) => {
      if (!isRestaurantId(lobby.name)) return new Response("Not Found", { status: 404 });
      const params = new URL(connectionRequest.url).searchParams;
      const wantsKitchen = params.get("role") === "kitchen";
      const role = !wantsKitchen ? "guest" : (await verifyToken(secret, params.get("token"), lobby.name)) ? "kitchen" : "denied";
      const headers = new Headers(connectionRequest.headers);
      headers.set(ROLE_HEADER, role);
      return new Request(connectionRequest, { headers });
    };
    return (
      (await routePartykitRequest(request, env, {
        onBeforeConnect: authorizeConnection,
        onBeforeRequest: () => new Response("Not Found", { status: 404 }),
      })) ?? new Response("Not Found", { status: 404 })
    );
  },
} satisfies ExportedHandler<Cloudflare.Env>;
