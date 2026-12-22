"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, {});
  return (
    <form action={action} className="flex w-full max-w-xs flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <input name="email" type="email" autoComplete="username" required placeholder="メールアドレス"
        className="rounded border border-[var(--ink)]/30 bg-white/70 px-3 py-2" />
      <input name="password" type="password" autoComplete="current-password" required placeholder="パスワード"
        className="rounded border border-[var(--ink)]/30 bg-white/70 px-3 py-2" />
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="rounded bg-[var(--ink)] py-2 font-bold text-[var(--paper)] disabled:opacity-50">
        {pending ? "…" : "ひらく"}
      </button>
    </form>
  );
}
