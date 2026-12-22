import { expect, test } from "vitest";
import { safeNext } from "@/lib/auth/safeNext";

test("アプリ内のパスはそのまま", () => {
  expect(safeNext("/city/13101?x=1")).toBe("/city/13101?x=1");
  expect(safeNext("/?pref=13")).toBe("/?pref=13");
});

test("外部に飛ぶものは / にする", () => {
  for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "https://evil.com", "evil.com", "", "/\n/evil.com"]) {
    expect(safeNext(bad)).toBe("/");
  }
});
