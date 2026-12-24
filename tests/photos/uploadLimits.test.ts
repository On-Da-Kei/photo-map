import { expect, test } from "vitest";
import nextConfig from "../../next.config";
import { MAX_FILE_BYTES, MAX_VIDEO_BYTES } from "@/lib/photos/validate";

test("高画質の写真（1枚あたり最大20MB）を受け付け、proxy が途中で切らない（動画の分も含む）", () => {
  expect(MAX_FILE_BYTES).toBe(20 * 1024 * 1024);
  // 元の写真・フィルター版・動画を1回で送るので、proxy の上限はその合計より大きくする
  expect(nextConfig.experimental?.proxyClientMaxBodySize).toBe("150mb");
});

test("動画は1本100MBまで（30秒のきれいモードが収まる大きさ）、proxy はそれと写真2枚の合計より大きい", () => {
  expect(MAX_VIDEO_BYTES).toBe(100 * 1024 * 1024);
  expect(150 * 1024 * 1024).toBeGreaterThan(MAX_VIDEO_BYTES + 2 * MAX_FILE_BYTES);
});
