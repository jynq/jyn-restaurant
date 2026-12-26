const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));

const importHmacKey = (secret: string) =>
  crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

export async function signToken(secret: string, restaurant: string, lifetimeMs: number, now = Date.now()): Promise<string> {
  const payload = toBase64Url(encoder.encode(JSON.stringify({ r: restaurant, exp: now + lifetimeMs })));
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await importHmacKey(secret), encoder.encode(payload)));
  return `${payload}.${toBase64Url(signature)}`;
}

export async function verifyToken(secret: string, token: string | null, restaurant: string, now = Date.now()): Promise<boolean> {
  const [payload, signature] = token?.split(".") ?? [];
  if (!payload || !signature) return false;
  try {
    const authentic = await crypto.subtle.verify("HMAC", await importHmacKey(secret), fromBase64Url(signature), encoder.encode(payload));
    if (!authentic) return false;
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as { r?: string; exp?: number };
    return data.r === restaurant && typeof data.exp === "number" && data.exp > now;
  } catch {
    return false;
  }
}

const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));

export async function samePassword(given: string, expected: string): Promise<boolean> {
  const [givenDigest, expectedDigest] = await Promise.all([digest(given), digest(expected)]);
  let difference = 0;
  for (let index = 0; index < givenDigest.length; index++) difference |= givenDigest[index] ^ expectedDigest[index];
  return difference === 0;
}
