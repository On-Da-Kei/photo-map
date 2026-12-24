"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyCredentials } from "@/lib/auth/users";
import { safeNext } from "@/lib/auth/safeNext";
import { IS_DEMO } from "@/lib/demo/flag";
import { createSessionToken, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/auth/session";

export async function login(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  if (IS_DEMO) return { error: "デモ版ではログインできません" };
  const user = await verifyCredentials(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
  if (!user) return { error: "メールアドレスかパスワードが違います" };
  (await cookies()).set(SESSION_COOKIE, await createSessionToken({ userId: user.id, name: user.name }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  const next = String(form.get("next") ?? "/");
  redirect(safeNext(next));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
