import { afterEach, expect, test, vi } from "vitest";
import { hasSeenIntro, markIntroSeen } from "@/lib/demo/introFlag";

afterEach(() => vi.unstubAllGlobals());

test("localStorage が使えない（Cookie ブロックなど）ときも例外を出さず、未表示として扱う", () => {
  const blocked = { getItem: () => { throw new DOMException("denied", "SecurityError"); }, setItem: () => { throw new DOMException("full", "QuotaExceededError"); } };
  vi.stubGlobal("localStorage", blocked);
  expect(hasSeenIntro()).toBe(false);
  expect(() => markIntroSeen()).not.toThrow();
});

test("使えるときは、一度表示したら次からは出さない", () => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) });
  expect(hasSeenIntro()).toBe(false);
  markIntroSeen();
  expect(hasSeenIntro()).toBe(true);
});
