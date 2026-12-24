import { expect, test } from "vitest";
import { svgTransform, tweenTransform } from "@/lib/map/zoom";

const a = { k: 1, x: 0, y: 0 }, b = { k: 4, x: -1200, y: -800 };

test("始まりと終わりは、それぞれ元の位置と行き先", () => {
  expect(tweenTransform(a, b, 0)).toEqual(a);
  expect(tweenTransform(a, b, 1)).toEqual(b);
});

test("途中は減速しながら近づく（半分の時間で半分より先にいる）", () => {
  const mid = tweenTransform(a, b, 0.5);
  expect(mid.k).toBeGreaterThan(2.5);
  expect(mid.k).toBeLessThan(4);
});

test("時間の範囲外は端に丸める", () => {
  expect(tweenTransform(a, b, 1.5)).toEqual(b);
  expect(tweenTransform(a, b, -1)).toEqual(a);
});

test("SVG の transform 属性の文字列にする", () => {
  expect(svgTransform(b)).toBe("translate(-1200 -800) scale(4)");
});
