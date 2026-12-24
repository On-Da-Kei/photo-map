import { expect, test, vi } from "vitest";
import { photoFileName, saveToDevice } from "@/lib/photos/saveToDevice";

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
