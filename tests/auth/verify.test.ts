import { beforeEach, expect, test } from "vitest";
import { verifyCredentials, upsertUsers, parseAppUsers } from "@/lib/auth/users";
import { createSessionToken, readSessionToken } from "@/lib/auth/session";
import { resetDb } from "../setup-db";

beforeEach(async () => {
  await resetDb();
  await upsertUsers(parseAppUsers("おっと:otto@example.com:pass1,つま:tsuma@example.com:pass2"));
});

test("正しいパスワードなら {id, name}", async () => {
  const u = await verifyCredentials("otto@example.com", "pass1");
  expect(u).toMatchObject({ name: "おっと" });
  expect(u?.id).toMatch(/^[0-9a-f-]{36}$/);
});

test("間違ったパスワードなら null", async () => {
  expect(await verifyCredentials("otto@example.com", "nope")).toBeNull();
});

test("存在しない email なら null", async () => {
  expect(await verifyCredentials("who@example.com", "pass1")).toBeNull();
});

test("parseAppUsers はパスワードに : を含んでも壊れない", () => {
  expect(parseAppUsers("A:a@x.jp:p:q")).toEqual([{ name: "A", email: "a@x.jp", password: "p:q" }]);
});

test("セッショントークンは往復でき、改ざんされたら null", async () => {
  const t = await createSessionToken({ userId: "u1", name: "おっと" });
  expect(await readSessionToken(t)).toMatchObject({ userId: "u1", name: "おっと" });
  expect(await readSessionToken(t.slice(0, -2) + "xx")).toBeNull();
  expect(await readSessionToken(undefined)).toBeNull();
});
