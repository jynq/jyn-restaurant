import { expect, it } from "vitest";
import { networkOf, rateLimitKey } from "./network";

it("IPv4 compares the whole address", () => {
  expect(networkOf("203.0.113.7")).toEqual({ family: "v4", key: "203.0.113.7" });
  expect(networkOf("::ffff:203.0.113.7")).toEqual({ family: "v4", key: "203.0.113.7" });
});

it("IPv6 compares the /64 network regardless of notation and device suffix", () => {
  const kitchen = networkOf("2001:db8:0:12::1");
  expect(kitchen).toEqual({ family: "v6", key: "2001:db8:0:12" });
  expect(networkOf("2001:0db8:0000:0012:aaaa:bbbb:cccc:dddd")).toEqual(kitchen);
  expect(networkOf("2001:db8:0:13::1")).not.toEqual(kitchen);
});

it("an unknown address is not a network", () => {
  for (const address of [null, "", "abc", "1:2:3", "zz::1"]) expect(networkOf(address)).toBeNull();
});

it("changing the IPv6 suffix does not bypass the rate limit", () => {
  expect(rateLimitKey("login", "2001:db8:0:12::1")).toBe(rateLimitKey("login", "2001:db8:0:12::2"));
  expect(rateLimitKey("login", "2001:db8:0:12::1")).not.toBe(rateLimitKey("order", "2001:db8:0:12::1"));
  expect(rateLimitKey("login", "2001:db8:0:12::1")).not.toBe(rateLimitKey("login", "2001:db8:0:13::1"));
});
