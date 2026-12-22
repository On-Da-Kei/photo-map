import { expect, test } from "vitest";
import { formatDateStamp } from "@/lib/filter/stamp";

test("'YY MM DD 形式", () => {
  expect(formatDateStamp(new Date(2026, 11, 22))).toBe("'26 12 22");
  expect(formatDateStamp(new Date(2027, 0, 5))).toBe("'27 01 05");
});

test("ローカル時刻（Asia/Tokyo）の日付を使う", () => {
  expect(process.env.TZ).toBe("Asia/Tokyo");
  expect(formatDateStamp(new Date("2026-12-21T23:30:00Z"))).toBe("'26 12 22");
});
