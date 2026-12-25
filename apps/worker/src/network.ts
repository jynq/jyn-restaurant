/**
 * Strona nie może odczytać nazwy sieci Wi-Fi, więc porównujemy publiczne adresy IP:
 * telefony w Wi-Fi lokalu wychodzą do internetu tym samym adresem co ekran kuchni.
 */
export interface Network {
  family: "v4" | "v6";
  /** IPv4: cały adres. IPv6: pierwsze 64 bity, bo każde urządzenie w sieci ma własną końcówkę. */
  key: string;
}

export function networkOf(ip: string | null): Network | null {
  if (!ip) return null;
  const v4 = ip.match(/^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (v4) return { family: "v4", key: v4[1] };
  if (!ip.includes(":")) return null;

  const [head, tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return { family: "v6", key: groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":") };
}
