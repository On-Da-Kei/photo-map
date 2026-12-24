import { expect, test } from "vitest";
import { neighbor, swipeDirection } from "@/lib/photos/swipe";

test("左へ十分にスライドしたら次、右へなら前", () => {
  expect(swipeDirection(-80, 5)).toBe("next");
  expect(swipeDirection(80, -5)).toBe("prev");
});

test("短い動きや、縦の動き（スクロールのつもり）は無視する", () => {
  expect(swipeDirection(-20, 0)).toBeNull();
  expect(swipeDirection(-70, 90)).toBeNull();
});

test("前後の写真を選ぶ。端では止まる（ぐるっと回らない）", () => {
  const ids = ["a", "b", "c"];
  expect(neighbor(ids, "b", "next")).toBe("c");
  expect(neighbor(ids, "b", "prev")).toBe("a");
  expect(neighbor(ids, "c", "next")).toBeNull();
  expect(neighbor(ids, "a", "prev")).toBeNull();
  expect(neighbor(ids, "zzz", "next")).toBeNull();
});
