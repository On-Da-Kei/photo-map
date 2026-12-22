import { expect, test } from "vitest";
import { zoomTo } from "@/lib/map/zoom";

test("bounds を画面に収め、中心を画面中央に置く", () => {
  const z = zoomTo([[0, 0], [100, 100]], 400, 400);
  expect(z.k).toBeCloseTo(3.6);
  expect(50 * z.k + z.x).toBeCloseTo(200);
  expect(50 * z.k + z.y).toBeCloseTo(200);
});

test("横長の bounds は横幅で決まる", () => {
  const z = zoomTo([[0, 0], [200, 50]], 400, 400, 1);
  expect(z.k).toBeCloseTo(2);
});

test("大きさ 0 の bounds でも Infinity にならない", () => {
  expect(Number.isFinite(zoomTo([[10, 10], [10, 10]], 400, 400).k)).toBe(true);
});
