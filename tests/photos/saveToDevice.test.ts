import { expect, test, vi } from "vitest";
import { photoFileName, saveManyToDevice, saveToDevice } from "@/lib/photos/saveToDevice";

const blob = new Blob(["jpeg"], { type: "image/jpeg" });

test("ファイル名は撮影日時から作る（例: heisei-20261224-1530.jpg）", () => {
  expect(photoFileName("2026-12-24T06:30:00.000Z")).toBe("heisei-20261224-1530.jpg");
});

test("iPhone など共有できる端末では共有メニューを開く（そこで「画像を保存」を選ぶ）", async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  const nav = { canShare: () => true, share };
  expect(await saveToDevice(blob, "a.jpg", { nav, download: vi.fn() })).toBe("shared");
  const files = share.mock.calls[0][0].files as File[];
  expect(files[0].name).toBe("a.jpg");
  expect(files[0].type).toBe("image/jpeg");
});

test("共有メニューを閉じただけならエラーにしない", async () => {
  const nav = { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException("cancel", "AbortError")) };
  expect(await saveToDevice(blob, "a.jpg", { nav, download: vi.fn() })).toBe("cancelled");
});

test("共有できない端末（PC など）ではダウンロードする", async () => {
  const download = vi.fn();
  expect(await saveToDevice(blob, "a.jpg", { nav: {}, download })).toBe("downloaded");
  expect(download).toHaveBeenCalledWith(blob, "a.jpg");
});

test("複数枚は1回の共有メニューでまとめて渡す（iPhone では「N枚の画像を保存」）", async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  const nav = { canShare: () => true, share };
  const r = await saveManyToDevice([{ blob, name: "a.jpg" }, { blob, name: "b.jpg" }], { nav, download: vi.fn() });
  expect(r).toBe("shared");
  expect((share.mock.calls[0][0].files as File[]).map((f) => f.name)).toEqual(["a.jpg", "b.jpg"]);
});

test("同じ分に撮った写真はファイル名がぶつからないよう番号を付ける", async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  await saveManyToDevice([{ blob, name: "a.jpg" }, { blob, name: "a.jpg" }, { blob, name: "a.jpg" }], { nav: { canShare: () => true, share }, download: vi.fn() });
  expect((share.mock.calls[0][0].files as File[]).map((f) => f.name)).toEqual(["a.jpg", "a-2.jpg", "a-3.jpg"]);
});

test("共有できない端末では1枚ずつダウンロードする", async () => {
  const download = vi.fn();
  expect(await saveManyToDevice([{ blob, name: "a.jpg" }, { blob, name: "b.jpg" }], { nav: {}, download })).toBe("downloaded");
  expect(download.mock.calls.map((c) => c[1])).toEqual(["a.jpg", "b.jpg"]);
});

test("動画のファイル名は種類に合わせた拡張子にする", () => {
  expect(photoFileName("2026-12-24T06:30:00.000Z", "video/mp4")).toBe("heisei-20261224-1530.mp4");
  expect(photoFileName("2026-12-24T06:30:00.000Z", "video/webm;codecs=vp9")).toBe("heisei-20261224-1530.webm");
  expect(photoFileName("2026-12-24T06:30:00.000Z", "image/jpeg")).toBe("heisei-20261224-1530.jpg");
});
