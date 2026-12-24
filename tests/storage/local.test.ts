import { afterEach, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalStorage } from "@/lib/storage/local";

const dir = mkdtempSync(join(tmpdir(), "store-"));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test("put したものを get すると同じバイト列と contentType", async () => {
  const s = new LocalStorage(dir);
  await s.put("photos/abc/original.jpg", Buffer.from([1, 2, 3]), "image/jpeg");
  const got = await s.get("photos/abc/original.jpg");
  expect(got?.contentType).toBe("image/jpeg");
  expect([...got!.body]).toEqual([1, 2, 3]);
});

test("存在しないキーは null", async () => {
  expect(await new LocalStorage(dir).get("photos/none/original.jpg")).toBeNull();
});

test("ディレクトリをさかのぼるキーは拒否", async () => {
  await expect(new LocalStorage(dir).put("../evil.jpg", Buffer.from([1]), "image/jpeg")).rejects.toThrow();
});

test("delete でファイルが消え、もう一度消してもエラーにならない", async () => {
  const s = new LocalStorage(dir);
  await s.put("photos/abc/original.jpg", Buffer.from([1]), "image/jpeg");
  await s.delete("photos/abc/original.jpg");
  expect(await s.get("photos/abc/original.jpg")).toBeNull();
  await expect(s.delete("photos/abc/original.jpg")).resolves.toBeUndefined();
});
