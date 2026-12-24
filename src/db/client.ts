import postgres from "postgres";

declare global {
  var __sql: postgres.Sql | undefined;
}

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL が未設定です");
  return postgres(url, { onnotice: () => {} });
}

// 開発中のホットリロードで接続が増え続けないよう、グローバルに1つだけ持つ
function real(): postgres.Sql {
  return globalThis.__sql ?? (globalThis.__sql = create());
}

/**
 * 最初に使ったときに接続を作る。読みこむだけでは DATABASE_URL を見ないので、
 * DB を使わないデモ版（NEXT_PUBLIC_DEMO=1）は DATABASE_URL なしでビルド・起動できる。
 */
export const sql = new Proxy(function () {} as unknown as postgres.Sql, {
  apply: (_t, thisArg, args) => Reflect.apply(real() as unknown as (...a: unknown[]) => unknown, thisArg, args),
  get(_t, prop) {
    const s = real();
    const v = Reflect.get(s, prop, s);
    return typeof v === "function" ? v.bind(s) : v;
  },
});
