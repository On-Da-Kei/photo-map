import bcrypt from "bcryptjs";
import { sql } from "@/db/client";

export type AppUser = { name: string; email: string; password: string };

/** "名前:email:password,名前:email:password" を分解する。パスワードには : を含められる */
export function parseAppUsers(value: string): AppUser[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [name, email, ...rest] = entry.split(":");
      const password = rest.join(":");
      if (!name || !email || !password) throw new Error(`APP_USERS の形式が不正です: ${entry}`);
      return { name, email: email.toLowerCase(), password };
    });
}

export async function upsertUsers(users: AppUser[]) {
  for (const u of users) {
    const hash = await bcrypt.hash(u.password, 10);
    await sql`
      INSERT INTO users (name, email, password_hash) VALUES (${u.name}, ${u.email}, ${hash})
      ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash`;
  }
}

export async function verifyCredentials(email: string, password: string): Promise<{ id: string; name: string } | null> {
  const [row] = await sql<{ id: string; name: string; password_hash: string }[]>`
    SELECT id, name, password_hash FROM users WHERE email = ${email.trim().toLowerCase()}`;
  if (!row) return null;
  return (await bcrypt.compare(password, row.password_hash)) ? { id: row.id, name: row.name } : null;
}
