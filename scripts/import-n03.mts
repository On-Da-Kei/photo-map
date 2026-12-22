// 使い方: npm run import:n03 -- <N03のshpまたはgeojson> [--encoding=shiftjis] [--test]
import { execFileSync } from "node:child_process";
import { createReadStream, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import postgres from "postgres";
import { config } from "dotenv";
import { importFeatures } from "./lib/import.ts";

config({ path: ".env.local" });
const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith("--"));
if (!input) throw new Error("入力ファイルを指定してください");
const encoding = args.find((a) => a.startsWith("--encoding="))?.split("=")[1];
const url = args.includes("--test") ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;

const dir = mkdtempSync(join(tmpdir(), "n03-"));
const ndjson = join(dir, "n03.ndjson");
console.log("mapshaper で NDJSON に変換中…");
execFileSync(process.execPath, [
  "node_modules/mapshaper/bin/mapshaper", "-i", input, ...(encoding ? [`encoding=${encoding}`] : []),
  "-o", ndjson, "format=geojson", "ndjson",
], { stdio: "inherit" });

async function* features() {
  const rl = createInterface({ input: createReadStream(ndjson, "utf8"), crlfDelay: Infinity });
  for await (const line of rl) if (line.trim()) yield JSON.parse(line);
}

const sql = postgres(url!, { onnotice: () => {} });
console.log("DB に取り込み中（数分かかります）…");
const n = await importFeatures(sql, features());
await sql.end();
rmSync(dir, { recursive: true, force: true });
console.log(`municipalities: ${n} 件`);
