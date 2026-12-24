import { expect, test } from "vitest";
import { isFilteredMode, MODES, modeLabel } from "@/lib/filter/heisei";

test("撮影モードは平成フィルター3種と「きれい」の4つ。きれいは最後", () => {
  expect(MODES.map((m) => m.label)).toEqual(["コンデジ", "写ルンです", "夜フラッシュ", "きれい"]);
});

test("きれいはフィルターも日付も付けない", () => {
  expect(isFilteredMode("clear")).toBe(false);
  expect(isFilteredMode("compact")).toBe(true);
});

test("保存された写真のモード名を表示用の名前にする（知らない値はそのまま）", () => {
  expect(modeLabel("clear")).toBe("きれい");
  expect(modeLabel("night")).toBe("夜フラッシュ");
  expect(modeLabel("none")).toBe("none");
});
