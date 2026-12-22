import { expect, test } from "vitest";
import { applyHeisei, PRESETS, type FilterParams } from "@/lib/filter/heisei";

const W = 32, H = 32;
const solid = (v: number) => {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  return d;
};
const zero: FilterParams = { warmth: 0, greenShadow: 0, contrast: 0, fade: 0, grain: 0, vignette: 0, bloom: 0, scale: 1 };
const px = (d: Uint8ClampedArray, x: number, y: number) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
const lum = ([r, g, b]: number[]) => 0.299 * r + 0.587 * g + 0.114 * b;

test("warmth > 0 なら中央は R > B", () => {
  const d = solid(128);
  applyHeisei(d, W, H, { ...zero, warmth: 0.5 });
  const [r, , b] = px(d, 16, 16);
  expect(r).toBeGreaterThan(b);
});

test("vignette > 0 なら角は中央より暗い", () => {
  const d = solid(160);
  applyHeisei(d, W, H, { ...zero, vignette: 0.6 });
  expect(lum(px(d, 0, 0))).toBeLessThan(lum(px(d, 16, 16)));
});

test("同じ seed なら出力が一致し、違う seed なら違う", () => {
  const a = solid(120), b = solid(120), c = solid(120);
  applyHeisei(a, W, H, { ...zero, grain: 0.5 }, 42);
  applyHeisei(b, W, H, { ...zero, grain: 0.5 }, 42);
  applyHeisei(c, W, H, { ...zero, grain: 0.5 }, 7);
  expect([...a]).toEqual([...b]);
  expect([...a]).not.toEqual([...c]);
});

test("fade > 0 なら黒が持ち上がる", () => {
  const d = solid(0);
  applyHeisei(d, W, H, { ...zero, fade: 0.3 });
  expect(px(d, 16, 16)[0]).toBeGreaterThan(0);
});

test("全パラメータ 0 なら画像は変わらない", () => {
  const d = solid(100);
  applyHeisei(d, W, H, zero);
  expect([...d]).toEqual([...solid(100)]);
});

test("bloom は明るい部分の周りを明るくにじませる", () => {
  const d = solid(40);
  for (let y = 14; y < 18; y++) for (let x = 14; x < 18; x++) { const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; }
  applyHeisei(d, W, H, { ...zero, bloom: 0.8 });
  expect(lum(px(d, 12, 16))).toBeGreaterThan(40);
  expect(lum(px(d, 0, 0))).toBeLessThan(45);
});

test("アルファは変えない。プリセットは3つ", () => {
  const d = solid(128);
  applyHeisei(d, W, H, PRESETS.utsurun.params, 1);
  expect(px(d, 5, 5)[3]).toBe(255);
  expect(Object.keys(PRESETS)).toEqual(["compact", "utsurun", "night"]);
  expect(PRESETS.compact.label).toBe("コンデジ");
});
