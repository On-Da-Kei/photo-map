import { expect, test } from "vitest";
import nextConfig from "../../next.config";
import { MAX_FILE_BYTES } from "@/lib/photos/validate";

test("高画質の写真（1枚あたり最大20MB）を受け付け、proxy が途中で切らない", () => {
  expect(MAX_FILE_BYTES).toBe(20 * 1024 * 1024);
  // 元の写真とフィルター版の2枚を1回で送るので、proxy の上限はその合計より大きくする
  expect(nextConfig.experimental?.proxyClientMaxBodySize).toBe("45mb");
});
