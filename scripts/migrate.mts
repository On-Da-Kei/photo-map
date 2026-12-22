import { readFileSync } from "node:fs";
import postgres from "postgres";
import { config } from "dotenv";

config({ path: ".env.local" });

const url = process.argv[2] === "--test" ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL が未設定です");

const sql = postgres(url, { onnotice: () => {} });
await sql.unsafe(readFileSync("db/schema.sql", "utf8"));
await sql.end();
console.log("migrated", url.replace(/:[^:@]+@/, ":***@"));
