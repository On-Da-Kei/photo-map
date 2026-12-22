import { expect, test } from "vitest";
import { buildUploadForm, fitSize } from "@/components/camera/capture";

test("fitSize は長辺 1600 に縮め、小さい画像はそのまま", () => {
  expect(fitSize(4032, 3024)).toEqual({ width: 1600, height: 1200 });
  expect(fitSize(3024, 4032)).toEqual({ width: 1200, height: 1600 });
  expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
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
