import { getSession } from "@/lib/auth/current";
import { locate } from "@/lib/geo/locate";
import { getStorage, photoKeys } from "@/lib/storage";
import { insertPhoto, listByCity, listByPref, listUnlocated } from "@/lib/photos/repo";
import { badRequest, MAX_FILE_BYTES, parseCoords, unauthorized } from "@/lib/photos/validate";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return unauthorized();

  const form = await request.formData();
  const original = form.get("original");
  const filtered = form.get("filtered");
  if (!(original instanceof Blob) || !(filtered instanceof Blob)) return badRequest("original と filtered が必要です");
  if (original.size > MAX_FILE_BYTES || filtered.size > MAX_FILE_BYTES) {
    return Response.json({ error: "ファイルが大きすぎます" }, { status: 413 });
  }
  const filter = String(form.get("filter") ?? "").slice(0, 32) || "none";
  const takenAt = new Date(String(form.get("takenAt") ?? ""));
  if (Number.isNaN(takenAt.getTime())) return badRequest("takenAt が不正です");
  const coords = parseCoords(form.get("lat"), form.get("lng"));
  if (coords === "invalid") return badRequest("緯度経度が不正です");

  const id = crypto.randomUUID();
  const keys = photoKeys(id);
  const storage = getStorage();
  await Promise.all([
    storage.put(keys.original, Buffer.from(await original.arrayBuffer()), "image/jpeg"),
    storage.put(keys.filtered, Buffer.from(await filtered.arrayBuffer()), "image/jpeg"),
  ]);
  const place = coords ? await locate(coords.lat, coords.lng) : null;
  await insertPhoto({
    id, userId: session.userId, originalKey: keys.original, filteredKey: keys.filtered, filter, takenAt,
    lat: coords?.lat ?? null, lng: coords?.lng ?? null, place,
  });
  return Response.json({ id, place }, { status: 201 });
}

export async function GET(request: Request) {
  if (!(await getSession())) return unauthorized();
  const q = new URL(request.url).searchParams;
  const city = q.get("city"), pref = q.get("pref");
  if (city && /^\d{5}$/.test(city)) return Response.json(await listByCity(city));
  if (pref && /^\d{2}$/.test(pref)) return Response.json(await listByPref(pref));
  if (q.get("unlocated") === "1") return Response.json(await listUnlocated());
  return badRequest("city, pref, unlocated のどれかを指定してください");
}
