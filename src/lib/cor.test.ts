import { expect, it } from "vitest";
import { tint } from "./cor";

it("tint aceita hex, var() e alfa em byte ou fração", () => {
  expect(tint("#4ACEAD", 0x20)).toBe("color-mix(in srgb, #4ACEAD 12.5%, transparent)");
  expect(tint("var(--rise-pos)", 0.5)).toBe("color-mix(in srgb, var(--rise-pos) 50%, transparent)");
  expect(tint(undefined, 0xff)).toBe("color-mix(in srgb, var(--rise-fg-3) 100%, transparent)");
});
