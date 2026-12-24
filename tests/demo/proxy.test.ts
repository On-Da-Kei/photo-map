import { afterEach, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

async function loadProxy(demo: boolean) {
  vi.resetModules();
  if (demo) vi.stubEnv("NEXT_PUBLIC_DEMO", "1");
  else vi.stubEnv("NEXT_PUBLIC_DEMO", "");
  return (await import("@/proxy")).proxy;
}
const req = (path: string) => new NextRequest(new URL(path, "https://example.test"));

afterEach(() => vi.unstubAllEnvs());

test("デモ版: ログインなしで地図を開ける", async () => {
  const proxy = await loadProxy(true);
  const res = await proxy(req("/"));
  expect(res.headers.get("x-middleware-next")).toBe("1");
});

test("デモ版: ログイン画面と API は存在しない（404）", async () => {
  const proxy = await loadProxy(true);
  expect((await proxy(req("/login"))).status).toBe(404);
  expect((await proxy(req("/api/photos"))).status).toBe(404);
  expect((await proxy(req("/api/stats"))).status).toBe(404);
});

test("フラグなしなら従来どおりログインを求める", async () => {
  const proxy = await loadProxy(false);
  const page = await proxy(req("/"));
  expect(page.status).toBe(307);
  expect(page.headers.get("location")).toBe("https://example.test/login?next=%2F");
  expect((await proxy(req("/api/stats"))).status).toBe(401);
});
