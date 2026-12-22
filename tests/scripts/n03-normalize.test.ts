import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { normalizeN03 } from "../../scripts/lib/n03-normalize";

const fc = JSON.parse(readFileSync("tests/fixtures/n03-mini.geojson", "utf8"));
const [nishi, naka, chiyoda, mitei] = fc.features.map((f: { properties: Record<string, string> }) => f.properties);

test("政令市の区は親の市にまとめる", () => {
  expect(normalizeN03(nishi)).toEqual({ code: "14100", prefCode: "14", prefName: "神奈川県", cityName: "横浜市" });
  expect(normalizeN03(naka)).toMatchObject({ code: "14100", cityName: "横浜市" });
});

test("東京23区は区のまま", () => {
  expect(normalizeN03(chiyoda)).toEqual({ code: "13101", prefCode: "13", prefName: "東京都", cityName: "千代田区" });
});

test("所属未定地は null", () => {
  expect(normalizeN03(mitei)).toBeNull();
});

test("川崎市の区は横浜市ではなく川崎市になる", () => {
  expect(normalizeN03({ N03_001: "神奈川県", N03_004: "川崎区", N03_007: "14131" })).toMatchObject({ code: "14130", cityName: "川崎市" });
});

test("相模原市（14150）とその区は川崎市に吸収されない", () => {
  expect(normalizeN03({ N03_001: "神奈川県", N03_004: "緑区", N03_007: "14151" })).toMatchObject({ code: "14150", cityName: "相模原市" });
  expect(normalizeN03({ N03_001: "神奈川県", N03_004: "相模原市", N03_007: "14150" })).toMatchObject({ code: "14150", cityName: "相模原市" });
});
