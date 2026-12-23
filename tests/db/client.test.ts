import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test("DATABASE_URL がなくても読みこむだけなら落ちない（デモ版のビルド用）。使った時点でエラー", async () => {
  vi.stubEnv("DATABASE_URL", "");
  const saved = globalThis.__sql;
  globalThis.__sql = undefined;
  try {
    const { sql } = await import("@/db/client");
    expect(() => sql`select 1`).toThrow("DATABASE_URL が未設定です");
  } finally {
    globalThis.__sql = saved;
  }
});
