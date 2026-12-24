import { expect, test } from "vitest";
import { IDENTITY, userZoomLimits } from "@/lib/map/zoom";

test("全国表示では縮小できず、動かせるのは地図の範囲内だけ", () => {
  expect(userZoomLimits(IDENTITY, 800, 900)).toEqual({ scaleExtent: [1, 8], translateExtent: [[0, 0], [800, 900]] });
});

test("県の画面では、日本全体が見えるところまで縮められ、日本全体の範囲で動かせる", () => {
  const t = { k: 4, x: -1200, y: -800 }; // 県に寄った状態
  const { scaleExtent, translateExtent } = userZoomLimits(t, 800, 900);
  expect(scaleExtent).toEqual([0.25, 8]);
  // 県の拡大を掛けた後の日本全体（-1200..2000, -800..2800）と画面（0..800, 0..900）を合わせた範囲
  expect(translateExtent).toEqual([[-1200, -800], [2000, 2800]]);
});
