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
export const sql: postgres.Sql = globalThis.__sql ?? (globalThis.__sql = create());
