import { afterEach, expect, test, vi } from "vitest";
import { apiStore } from "@/lib/photos/apiStore";

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("add は /api/photos に写真を POST し、判定結果を返す", async () => {
  const fetchMock = vi.fn(async () => json({ id: "x", place: null }, 201));
  vi.stubGlobal("fetch", fetchMock);
  const res = await apiStore.add({
    original: new Blob(["o"]), filtered: new Blob(["f"]), filter: "night", takenAt: new Date("2026-12-24T00:00:00Z"), coords: { lat: 35, lng: 139 },
  });
  expect(res).toEqual({ place: null });
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("/api/photos");
  expect(init.method).toBe("POST");
  const body = init.body as FormData;
  expect(body.get("filter")).toBe("night");
  expect(body.get("lat")).toBe("35");
});

test("ログインが切れていたら分かるメッセージで失敗する", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => json({ error: "unauthorized" }, 401)));
  await expect(apiStore.add({ original: new Blob(), filtered: new Blob(), filter: "compact", takenAt: new Date(), coords: null }))
    .rejects.toThrow("ログインが切れました。もう一度ログインしてください。");
});

test("setLocation は PATCH を送り、失敗時は null", async () => {
  const fetchMock = vi.fn(async () => json({ place: { prefCode: "47", prefName: "沖縄県", cityCode: "47201", cityName: "那覇市" } }));
  vi.stubGlobal("fetch", fetchMock);
  expect(await apiStore.setLocation("abc", 26.2, 127.7)).toMatchObject({ place: { cityName: "那覇市" } });
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("/api/photos/abc");
  expect(init.method).toBe("PATCH");
  vi.stubGlobal("fetch", vi.fn(async () => json({}, 404)));
  expect(await apiStore.setLocation("abc", 26.2, 127.7)).toBeNull();
});

test("remove は DELETE を送り、成功なら true、失敗なら false", async () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  expect(await apiStore.remove("abc")).toBe(true);
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("/api/photos/abc");
  expect(init.method).toBe("DELETE");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 500 })));
  expect(await apiStore.remove("abc")).toBe(false);
});
