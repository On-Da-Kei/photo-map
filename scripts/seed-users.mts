// 使い方: npm run seed:users   （.env.local の APP_USERS から作成・更新）
import { config } from "dotenv";
config({ path: ".env.local" });
const { parseAppUsers, upsertUsers } = await import("../src/lib/auth/users.ts");
const { sql } = await import("../src/db/client.ts");
const users = parseAppUsers(process.env.APP_USERS ?? "");
await upsertUsers(users);
await sql.end();
console.log(`users: ${users.map((u) => u.name).join(", ")}`);
