import { getSession } from "@/lib/auth/current";
import { locate } from "@/lib/geo/locate";
import { getStorage, photoKeys } from "@/lib/storage";
import { insertPhoto, listByCity, listByPref, listUnlocated } from "@/lib/photos/repo";
import { badRequest, MAX_FILE_BYTES, MAX_VIDEO_BYTES, parseCoords, unauthorized } from "@/lib/photos/validate";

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
  // 動画のときは、original / filtered が表紙の画像になる
  const video = form.get("video");
  let durationMs: number | null = null;
  if (video !== null) {
    if (!(video instanceof Blob) || !video.type.startsWith("video/")) return badRequest("video は動画ファイルにしてください");
    if (video.size > MAX_VIDEO_BYTES) return Response.json({ error: "動画が大きすぎます" }, { status: 413 });
    durationMs = Math.round(Number(form.get("durationMs")));
    if (!Number.isFinite(durationMs) || durationMs <= 0) return badRequest("durationMs が必要です");
  }
  const filter = String(form.get("filter") ?? "").slice(0, 32) || "none";
  const takenAt = new Date(String(form.get("takenAt") ?? ""));
  if (Number.isNaN(takenAt.getTime())) return badRequest("takenAt が不正です");
  const coords = parseCoords(form.get("lat"), form.get("lng"));
  if (coords === "invalid") return badRequest("緯度経度が不正です");

  const id = crypto.randomUUID();
  const keys = photoKeys(id);
  const storage = getStorage();
  const videoType = video instanceof Blob ? video.type.split(";")[0] : null;
  const videoKey = videoType ? keys.video(videoType) : null;
  await Promise.all([
    storage.put(keys.original, Buffer.from(await original.arrayBuffer()), "image/jpeg"),
    storage.put(keys.filtered, Buffer.from(await filtered.arrayBuffer()), "image/jpeg"),
    ...(video instanceof Blob && videoKey && videoType ? [storage.put(videoKey, Buffer.from(await video.arrayBuffer()), videoType)] : []),
  ]);
  const place = coords ? await locate(coords.lat, coords.lng) : null;
  await insertPhoto({
    id, userId: session.userId, originalKey: keys.original, filteredKey: keys.filtered, filter, takenAt,
    lat: coords?.lat ?? null, lng: coords?.lng ?? null, place, videoKey, durationMs,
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
