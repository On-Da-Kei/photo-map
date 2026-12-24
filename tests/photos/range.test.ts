import { expect, test } from "vitest";
import { parseRange } from "@/lib/photos/range";

test("Range がなければ全体", () => {
  expect(parseRange(null, 1000)).toEqual({ kind: "full" });
});

test("bytes=0-1 は先頭2バイト（iPhone の Safari が最初に送ってくる形）", () => {
  expect(parseRange("bytes=0-1", 1000)).toEqual({ kind: "partial", start: 0, end: 1 });
});

test("終わりを省くと最後まで、終わりが大きすぎれば最後に丸める", () => {
  expect(parseRange("bytes=500-", 1000)).toEqual({ kind: "partial", start: 500, end: 999 });
  expect(parseRange("bytes=500-5000", 1000)).toEqual({ kind: "partial", start: 500, end: 999 });
});

test("bytes=-100 は最後の100バイト", () => {
  expect(parseRange("bytes=-100", 1000)).toEqual({ kind: "partial", start: 900, end: 999 });
});

test("範囲外や読めない指定は 416 にする", () => {
  expect(parseRange("bytes=1000-", 1000)).toEqual({ kind: "invalid" });
  expect(parseRange("bytes=5-2", 1000)).toEqual({ kind: "invalid" });
  expect(parseRange("items=0-1", 1000)).toEqual({ kind: "invalid" });
});
