import { expect, test } from "vitest";
import { buildUploadForm, fitSize } from "@/components/camera/capture";

test("fitSize は指定した長辺に縮め、小さい画像はそのまま", () => {
  expect(fitSize(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
  expect(fitSize(3024, 4032, 1600)).toEqual({ width: 1200, height: 1600 });
  expect(fitSize(800, 600, 1600)).toEqual({ width: 800, height: 600 });
});

test("coords が null なら lat/lng を含めない。takenAt は ISO", () => {
  const f = buildUploadForm({ original: new Blob(["o"]), filtered: new Blob(["f"]), filter: "compact", takenAt: new Date("2026-12-22T03:00:00Z"), coords: null });
  expect(f.has("lat")).toBe(false);
  expect(f.has("lng")).toBe(false);
  expect(f.get("takenAt")).toBe("2026-12-22T03:00:00.000Z");
  expect(f.get("filter")).toBe("compact");
  expect(f.get("original")).toBeInstanceOf(Blob);
});

test("coords があれば文字列で入る", () => {
  const f = buildUploadForm({ original: new Blob(["o"]), filtered: new Blob(["f"]), filter: "utsurun", takenAt: new Date(), coords: { lat: 35.5, lng: 139.7 } });
  expect(f.get("lat")).toBe("35.5");
  expect(f.get("lng")).toBe("139.7");
});

test("元の写真は長辺4032px（iPhone の約1200万画素）までそのまま、フィルター版は長辺2400px", async () => {
  const { ORIGINAL_MAX_EDGE, FILTERED_MAX_EDGE, JPEG_QUALITY } = await import("@/components/camera/capture");
  expect(fitSize(4032, 3024, ORIGINAL_MAX_EDGE)).toEqual({ width: 4032, height: 3024 });
  expect(fitSize(4032, 3024, FILTERED_MAX_EDGE)).toEqual({ width: 2400, height: 1800 });
  // iOS Safari のキャンバスは約1677万画素まで。元の写真の上限はそれに収まる
  expect(ORIGINAL_MAX_EDGE * ORIGINAL_MAX_EDGE * 0.75).toBeLessThan(16_777_216);
  expect(JPEG_QUALITY).toBeGreaterThanOrEqual(0.9);
});

test("きれいモードの表示用は、元の写真と同じ大きさに日付だけ入れる", async () => {
  const { stampedSize, ORIGINAL_MAX_EDGE } = await import("@/components/camera/capture");
  expect(stampedSize(4032, 3024)).toEqual(fitSize(4032, 3024, ORIGINAL_MAX_EDGE));
});

test("フィルターの計算はプレビューでも保存でも同じ粗さ（カメラ映像の大きさや出力の大きさによらない）", async () => {
  const { filterLowSize, FILTER_BASE_EDGE } = await import("@/components/camera/capture");
  const { PRESETS } = await import("@/lib/filter/heisei");
  const p = PRESETS.compact.params;
  const want = fitSize(4032, 3024, Math.round(FILTER_BASE_EDGE * p.scale));
  expect(filterLowSize(4032, 3024, p)).toEqual(want);
  expect(filterLowSize(1920, 1440, p)).toEqual(want);
  // 平成感を強めるため、保存する写真の実際の細かさは長辺1000px未満にする
  expect(Math.max(want.width, want.height)).toBeLessThan(1000);
});

test("動画つきの送信フォームには、動画ファイルと長さ（ミリ秒）が入る", () => {
  const f = buildUploadForm({ original: new Blob(["o"]), filtered: new Blob(["f"]), filter: "clear", takenAt: new Date(0), coords: null,
    video: { blob: new Blob(["v"], { type: "video/mp4" }), durationMs: 1234.6 } });
  expect((f.get("video") as Blob).type).toBe("video/mp4");
  expect(f.get("durationMs")).toBe("1235");
});
