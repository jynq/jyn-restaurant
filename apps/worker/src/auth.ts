/**
 * Token kuchni bez zależności, wyłącznie Web Crypto:
 * `<payload base64url>.<HMAC-SHA256 base64url>`, payload to { r: lokal, exp: koniec ważności w ms }.
 */
const enc = new TextEncoder();

function toB64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const hmacKey = (secret: string) =>
  crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

export async function signToken(secret: string, restaurant: string, ttlMs: number, now = Date.now()): Promise<string> {
  const payload = toB64url(enc.encode(JSON.stringify({ r: restaurant, exp: now + ttlMs })));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(payload)));
  return `${payload}.${toB64url(sig)}`;
}

/** true tylko dla tokenu z poprawnym podpisem, dla tego lokalu i niewygasłego. */
export async function verifyToken(secret: string, token: string | null, restaurant: string, now = Date.now()): Promise<boolean> {
  const [payload, sig] = token?.split(".") ?? [];
  if (!payload || !sig) return false;
  try {
    if (!(await crypto.subtle.verify("HMAC", await hmacKey(secret), fromB64url(sig), enc.encode(payload)))) return false;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as { r?: string; exp?: number };
    return data.r === restaurant && typeof data.exp === "number" && data.exp > now;
  } catch {
    return false;
  }
}

/** Porównanie haseł przez skróty tej samej długości, w stałym czasie. */
export async function samePassword(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
