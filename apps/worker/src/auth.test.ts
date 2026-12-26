import { expect, it } from "vitest";
import { samePassword, signToken, verifyToken } from "./auth";

it("a token works only for its restaurant, with a valid signature and before it expires", async () => {
  const token = await signToken("sekret", "glowny", 1000, 0);
  expect(await verifyToken("sekret", token, "glowny", 999)).toBe(true);
  expect(await verifyToken("sekret", token, "glowny", 1000)).toBe(false);
  expect(await verifyToken("sekret", token, "demo-aaaaaaaaaaaaaaaa", 0)).toBe(false);
  expect(await verifyToken("inny", token, "glowny", 0)).toBe(false);
  for (const bad of [null, "", "a", "a.b", "%.%"]) expect(await verifyToken("sekret", bad, "glowny", 0)).toBe(false);
});

it("compares passwords", async () => {
  expect(await samePassword("zupa", "zupa")).toBe(true);
  expect(await samePassword("zupa", "zup")).toBe(false);
});
