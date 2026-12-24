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

test("DB を使うモジュール（写真・ユーザー・判定）も、読みこむだけなら DATABASE_URL を見ない", async () => {
  vi.stubEnv("DATABASE_URL", "");
  const saved = globalThis.__sql;
  globalThis.__sql = undefined;
  try {
    await import("@/lib/photos/repo");
    await import("@/lib/auth/users");
    await import("@/lib/geo/locate");
  } finally {
    globalThis.__sql = saved;
  }
});
