import { afterEach, expect, test, vi } from "vitest";
import { clearIntroSeen, hasSeenIntro, markIntroSeen } from "@/lib/demo/introFlag";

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

test("ログアウトすると、次に開いたときはまた案内から始まる（localStorage が使えなくても落ちない）", () => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) });
  markIntroSeen();
  clearIntroSeen();
  expect(hasSeenIntro()).toBe(false);
  vi.stubGlobal("localStorage", { removeItem: () => { throw new DOMException("denied", "SecurityError"); } });
  expect(() => clearIntroSeen()).not.toThrow();
});
