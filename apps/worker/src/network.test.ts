import { expect, it } from "vitest";
import { networkOf } from "./network";

it("IPv4 porównuje cały adres", () => {
  expect(networkOf("203.0.113.7")).toEqual({ family: "v4", key: "203.0.113.7" });
  expect(networkOf("::ffff:203.0.113.7")).toEqual({ family: "v4", key: "203.0.113.7" });
});

it("IPv6 porównuje sieć /64, niezależnie od zapisu i końcówki urządzenia", () => {
  const kitchen = networkOf("2001:db8:0:12::1");
  expect(kitchen).toEqual({ family: "v6", key: "2001:db8:0:12" });
  expect(networkOf("2001:0db8:0000:0012:aaaa:bbbb:cccc:dddd")).toEqual(kitchen);
  expect(networkOf("2001:db8:0:13::1")).not.toEqual(kitchen);
});

it("nieznany adres nie jest żadną siecią", () => {
  for (const ip of [null, "", "abc", "1:2:3", "zz::1"]) expect(networkOf(ip)).toBeNull();
});
