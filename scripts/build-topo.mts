// 使い方: npm run build:topo [-- --test]
// DB の municipalities から public/topo/japan.json（県）と public/topo/{prefCode}.json（市区町村）を作る
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import postgres from "postgres";
import { config } from "dotenv";

config({ path: ".env.local" });
const test = process.argv.includes("--test");
const sql = postgres((test ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL)!, { onnotice: () => {} });
const outDir = test ? join(tmpdir(), "topo-test") : "public/topo";
mkdirSync(outDir, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "topo-"));

const mapshaper = (...a: string[]) =>
  execFileSync(process.execPath, ["node_modules/mapshaper/bin/mapshaper", "-quiet", ...a], { stdio: "inherit" });

async function dump(file: string, prefCode?: string) {
  const rows = await sql`
    SELECT code, pref_code, pref_name, city_name, ST_AsGeoJSON(geom, 6) AS g
    FROM municipalities ${prefCode ? sql`WHERE pref_code = ${prefCode}` : sql``}`;
  const fc = {
    type: "FeatureCollection",
    features: rows.map((r) => ({
      type: "Feature",
      properties: { code: r.code, cityName: r.city_name, prefCode: r.pref_code, prefName: r.pref_name },
      geometry: JSON.parse(r.g),
    })),
  };
  writeFileSync(file, JSON.stringify(fc));
}

const all = join(work, "all.geojson");
await dump(all);
mapshaper("-i", all, "-simplify", "0.5%", "keep-shapes", "-dissolve", "prefCode", "copy-fields=prefName",
  "-rename-layers", "prefs", "-o", join(outDir, "japan.json"), "format=topojson", "quantization=100000");

const prefs = await sql`SELECT DISTINCT pref_code FROM municipalities ORDER BY 1`;
for (const { pref_code } of prefs) {
  const f = join(work, `${pref_code}.geojson`);
  await dump(f, pref_code);
  mapshaper("-i", f, "-simplify", "4%", "keep-shapes", "-filter-fields", "code,cityName",
    "-rename-layers", "cities", "-o", join(outDir, `${pref_code}.json`), "format=topojson", "quantization=100000");
}
await sql.end();
rmSync(work, { recursive: true, force: true });
console.log(`japan.json: ${(statSync(join(outDir, "japan.json")).size / 1024).toFixed(0)}KB, 県ファイル ${prefs.length} 個 → ${outDir}`);
