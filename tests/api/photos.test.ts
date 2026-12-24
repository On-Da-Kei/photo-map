import { afterAll, beforeEach, expect, test, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "@/db/client";
import { LocalStorage } from "@/lib/storage/local";
import { setStorage } from "@/lib/storage";
import { insertSquare, resetDb } from "../setup-db";

const session = { current: null as null | { userId: string; name: string } };
vi.mock("@/lib/auth/current", () => ({ getSession: async () => session.current }));

const { POST, GET } = await import("@/app/api/photos/route");
const { PATCH } = await import("@/app/api/photos/[id]/route");
const { GET: GET_IMAGE } = await import("@/app/api/photos/[id]/image/route");
const { GET: GET_STATS } = await import("@/app/api/stats/route");

const dir = mkdtempSync(join(tmpdir(), "photos-"));
const storage = new LocalStorage(dir);
setStorage(storage);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

beforeEach(async () => {
  await resetDb();
  await insertSquare("99001");
  const [u] = await sql`INSERT INTO users (name, email, password_hash) VALUES ('おっと', 'k@x.jp', 'x') RETURNING id`;
  session.current = { userId: u.id, name: "おっと" };
});

const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });

function form(extra: Record<string, string> = {}, opts: { noFiltered?: boolean; video?: Blob } = {}) {
  const f = new FormData();
  f.set("original", jpeg(), "o.jpg");
  if (!opts.noFiltered) f.set("filtered", jpeg(), "f.jpg");
  if (opts.video) f.set("video", opts.video, "v");
  f.set("filter", "compact");
  f.set("takenAt", "2026-12-22T03:00:00.000Z");
  for (const [k, v] of Object.entries(extra)) f.set(k, v);
  return new Request("http://t/api/photos", { method: "POST", body: f });
}
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const get = (qs: string) => GET(new Request(`http://t/api/photos?${qs}`));

test("lat/lng ありで POST すると 201、市が判定され、ストレージに2つ保存される", async () => {
  const res = await POST(form({ lat: "35.05", lng: "139.05" }));
  expect(res.status).toBe(201);
  const body = await res.json();
  expect(body.place.cityCode).toBe("99001");
  expect(await storage.get(`photos/${body.id}/original.jpg`)).not.toBeNull();
  expect(await storage.get(`photos/${body.id}/filtered.jpg`)).not.toBeNull();
});

test("lat/lng なしなら place は null で、場所未設定一覧に出る", async () => {
  const { id, place } = await (await POST(form())).json();
  expect(place).toBeNull();
  const list = await (await get("unlocated=1")).json();
  expect(list.map((p: { id: string }) => p.id)).toEqual([id]);
  expect(list[0]).toMatchObject({ userName: "おっと", imageUrl: `/api/photos/${id}/image` });
});

test("PATCH で場所を設定すると、場所未設定から消えて市の一覧に出る", async () => {
  const { id } = await (await POST(form())).json();
  const res = await PATCH(new Request("http://t", { method: "PATCH", body: JSON.stringify({ lat: 35.05, lng: 139.05 }) }), ctx(id));
  expect((await res.json()).place.cityCode).toBe("99001");
  expect(await (await get("unlocated=1")).json()).toEqual([]);
  const city = await (await get("city=99001")).json();
  expect(city[0]).toMatchObject({ id, cityName: "テスト市", prefCode: "99" });
  expect((await (await get("pref=99")).json()).length).toBe(1);
});

test("未ログインなら POST も画像取得も 401", async () => {
  const { id } = await (await POST(form())).json();
  session.current = null;
  expect((await POST(form())).status).toBe(401);
  expect((await GET_IMAGE(new Request(`http://t/api/photos/${id}/image`), ctx(id))).status).toBe(401);
  expect((await GET_STATS()).status).toBe(401);
});

test("画像はログイン中なら返り、?v=original で元画像", async () => {
  const { id } = await (await POST(form())).json();
  const res = await GET_IMAGE(new Request(`http://t/api/photos/${id}/image?v=original`), ctx(id));
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toBe("image/jpeg");
  expect(res.headers.get("cache-control")).toContain("private");
});

test("filtered が欠けていたら 400", async () => {
  expect((await POST(form({}, { noFiltered: true }))).status).toBe(400);
});

test("緯度経度が範囲外なら 400", async () => {
  expect((await POST(form({ lat: "135", lng: "139" }))).status).toBe(400);
});

test("存在しない写真の画像は 404、不正な id も 404", async () => {
  expect((await GET_IMAGE(new Request("http://t"), ctx("00000000-0000-0000-0000-000000000000"))).status).toBe(404);
  expect((await GET_IMAGE(new Request("http://t"), ctx("not-a-uuid"))).status).toBe(404);
});

test("stats は県別・市別の枚数", async () => {
  await POST(form({ lat: "35.05", lng: "139.05" }));
  await POST(form());
  expect(await (await GET_STATS()).json()).toEqual({ prefs: { "99": 1 }, cities: { "99001": 1 }, unlocated: 1 });
});

const { DELETE } = await import("@/app/api/photos/[id]/route");

test("DELETE で写真の記録と画像ファイルが消え、一覧と件数からも消える", async () => {
  const { id } = await (await POST(form({ lat: "35.05", lng: "139.05" }))).json();
  const res = await DELETE(new Request(`http://t/api/photos/${id}`, { method: "DELETE" }), ctx(id));
  expect(res.status).toBe(204);
  expect(await storage.get(`photos/${id}/original.jpg`)).toBeNull();
  expect(await storage.get(`photos/${id}/filtered.jpg`)).toBeNull();
  expect(await (await get("city=99001")).json()).toEqual([]);
  expect((await (await GET_STATS()).json()).cities).toEqual({});
});

test("ほかの人が撮った写真も消せる（2人で共有のアルバム）", async () => {
  const { id } = await (await POST(form())).json();
  const [u2] = await sql`INSERT INTO users (name, email, password_hash) VALUES ('つま', 'c@x.jp', 'x') RETURNING id`;
  session.current = { userId: u2.id, name: "つま" };
  expect((await DELETE(new Request(`http://t/api/photos/${id}`, { method: "DELETE" }), ctx(id))).status).toBe(204);
});

test("DELETE はログインなしなら 401、ない写真や不正な id は 404", async () => {
  const { id } = await (await POST(form())).json();
  expect((await DELETE(new Request("http://t", { method: "DELETE" }), ctx(crypto.randomUUID()))).status).toBe(404);
  expect((await DELETE(new Request("http://t", { method: "DELETE" }), ctx("not-a-uuid"))).status).toBe(404);
  session.current = null;
  expect((await DELETE(new Request("http://t", { method: "DELETE" }), ctx(id))).status).toBe(401);
});

const { GET: GET_VIDEO } = await import("@/app/api/photos/[id]/video/route");
const mp4 = (n = 1000) => new Blob([new Uint8Array(n).map((_, i) => i % 256)], { type: "video/mp4" });

test("動画つきで POST すると、一覧に videoUrl と長さが出る（写真は videoUrl が null）", async () => {
  const { id } = await (await POST(form({ durationMs: "12345" }, { video: mp4() }))).json();
  const { id: photoId } = await (await POST(form())).json();
  const list = await (await get("unlocated=1")).json();
  const v = list.find((p: { id: string }) => p.id === id);
  expect(v).toMatchObject({ videoUrl: `/api/photos/${id}/video`, durationMs: 12345 });
  expect(list.find((p: { id: string }) => p.id === photoId).videoUrl).toBeNull();
});

test("動画は全体でも、Range で一部だけでも取り出せる（iPhone の再生に必要）", async () => {
  const { id } = await (await POST(form({ durationMs: "1000" }, { video: mp4(1000) }))).json();
  const full = await GET_VIDEO(new Request(`http://t/api/photos/${id}/video`), ctx(id));
  expect(full.status).toBe(200);
  expect(full.headers.get("Content-Type")).toBe("video/mp4");
  expect(full.headers.get("Accept-Ranges")).toBe("bytes");
  expect((await full.arrayBuffer()).byteLength).toBe(1000);

  const part = await GET_VIDEO(new Request(`http://t/api/photos/${id}/video`, { headers: { Range: "bytes=10-19" } }), ctx(id));
  expect(part.status).toBe(206);
  expect(part.headers.get("Content-Range")).toBe("bytes 10-19/1000");
  expect([...new Uint8Array(await part.arrayBuffer())]).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);

  const bad = await GET_VIDEO(new Request(`http://t/api/photos/${id}/video`, { headers: { Range: "bytes=5000-" } }), ctx(id));
  expect(bad.status).toBe(416);
});

test("動画でないファイルや長さのない動画は 400、大きすぎる動画は 413", async () => {
  expect((await POST(form({ durationMs: "1000" }, { video: new Blob(["x"], { type: "text/plain" }) }))).status).toBe(400);
  expect((await POST(form({}, { video: mp4() }))).status).toBe(400);
});

test("写真の id で動画を取り出すと 404、ログインなしは 401", async () => {
  const { id } = await (await POST(form())).json();
  expect((await GET_VIDEO(new Request("http://t"), ctx(id))).status).toBe(404);
  session.current = null;
  expect((await GET_VIDEO(new Request("http://t"), ctx(id))).status).toBe(401);
});

test("動画を削除すると動画ファイルも消える", async () => {
  const { id } = await (await POST(form({ durationMs: "1000" }, { video: mp4() }))).json();
  await DELETE(new Request("http://t", { method: "DELETE" }), ctx(id));
  expect(await storage.get(`photos/${id}/video.mp4`)).toBeNull();
});
