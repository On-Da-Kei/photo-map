import { expect, test } from "vitest";
import { prefTapTarget } from "@/lib/map/tap";

test("全国表示で県を押すと、その県を開く", () => {
  expect(prefTapTarget("13", null)).toBe("13");
});

test("県を選んでいる間に別の県を押すと、全国に戻らずその県へ切り替える", () => {
  expect(prefTapTarget("14", "13")).toBe("14");
});

test("選んでいる県そのもの（市区町村の下）を押しても何もしない", () => {
  expect(prefTapTarget("13", "13")).toBeNull();
});
