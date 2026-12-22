/** ログイン後の戻り先。アプリ内のパス以外（//, /\, 制御文字, 絶対URL）は / にする */
export function safeNext(next: string): string {
  if (!next.startsWith("/") || /[\\\u0000-\u001f]/.test(next)) return "/";
  const base = "http://app.invalid";
  const u = new URL(next, base);
  return u.origin === base ? u.pathname + u.search : "/";
}
