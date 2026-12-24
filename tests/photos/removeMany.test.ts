import { expect, test, vi } from "vitest";
import { removeMany } from "@/lib/photos/removeMany";

test("全部消せたら、消えた id を全部返す", async () => {
  const remove = vi.fn(async () => true);
  expect(await removeMany(["a", "b"], remove)).toEqual({ removed: ["a", "b"], failed: 0 });
});

test("一部が消せなくても残りは消し、消せなかった数を返す（通信エラーも失敗として数える）", async () => {
  const remove = vi.fn(async (id: string) => {
    if (id === "b") return false;
    if (id === "c") throw new Error("offline");
    return true;
  });
  expect(await removeMany(["a", "b", "c", "d"], remove)).toEqual({ removed: ["a", "d"], failed: 2 });
});
