import { expect, test } from "vitest";
import { formatDuration, MAX_RECORD_MS, pickRecorderType, recorderBitrate } from "@/components/camera/recorder";

test("iPhone で使える mp4 を優先し、だめなら webm、どれもだめなら null", () => {
  expect(pickRecorderType((t) => t.startsWith("video/mp4"))).toMatch(/^video\/mp4/);
  expect(pickRecorderType((t) => t.startsWith("video/webm"))).toMatch(/^video\/webm/);
  expect(pickRecorderType(() => false)).toBeNull();
});

test("録画は30秒まで", () => {
  expect(MAX_RECORD_MS).toBe(30_000);
});

test("きれいはなめらかで高め、平成フィルターはケータイ動画らしく低めのビットレート", () => {
  expect(recorderBitrate("clear")).toBe(8_000_000);
  expect(recorderBitrate("compact")).toBe(2_500_000);
  // 30秒が動画の上限（100MB）に余裕を持って収まる
  expect((recorderBitrate("clear") / 8) * 30 + 2_000_000).toBeLessThan(100 * 1024 * 1024);
});

test("経過時間は 0:07 のように表示する", () => {
  expect(formatDuration(7_400)).toBe("0:07");
  expect(formatDuration(30_000)).toBe("0:30");
  expect(formatDuration(65_000)).toBe("1:05");
});
