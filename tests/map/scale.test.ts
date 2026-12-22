import { expect, test } from "vitest";
import { fillFor, UNVISITED, RAMP } from "@/lib/map/scale";

test("0 枚は未訪問色", () => {
  expect(fillFor(0, 10)).toBe(UNVISITED);
  expect(fillFor(0, 0)).toBe(UNVISITED);
});

test("最大値が 1 でも壊れず一番濃い色", () => {
  expect(fillFor(1, 1)).toBe(RAMP[RAMP.length - 1]);
});

test("多いほど濃い", () => {
  expect(fillFor(1, 10)).toBe(RAMP[0]);
  expect(fillFor(10, 10)).toBe(RAMP[RAMP.length - 1]);
  expect(fillFor(10, 10)).not.toBe(fillFor(1, 10));
  expect(RAMP.length).toBe(5);
});
