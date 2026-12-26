export interface Network {
  family: "v4" | "v6";
  key: string;
}

export function networkOf(address: string | null): Network | null {
  if (!address) return null;
  const ipv4 = address.match(/^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (ipv4) return { family: "v4", key: ipv4[1] };
  if (!address.includes(":")) return null;

  const [head, tail] = address.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const missing = Math.max(0, 8 - left.length - right.length);
  const groups = tail === undefined ? left : [...left, ...Array<string>(missing).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  return { family: "v6", key: groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(":") };
}

export const rateLimitKey = (scope: string, address: string | null) => `${scope}:${networkOf(address)?.key ?? "local"}`;
