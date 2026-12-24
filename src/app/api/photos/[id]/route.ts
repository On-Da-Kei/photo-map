import { getSession } from "@/lib/auth/current";
import { locate } from "@/lib/geo/locate";
import { deletePhoto, updateLocation } from "@/lib/photos/repo";
import { getStorage } from "@/lib/storage";
import { badRequest, notFound, parseCoords, unauthorized, UUID_RE } from "@/lib/photos/validate";

/** 写真を消す。2人で共有のアルバムなので、どちらが撮った写真でも消せる */
export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return unauthorized();
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return notFound();
  // 先に記録を消して画面から見えなくし、それからファイルを消す
  const keys = await deletePhoto(id);
  if (!keys) return notFound();
  const storage = getStorage();
  await Promise.all(keys.map((k) => storage.delete(k)));
  return new Response(null, { status: 204 });
}

/** 場所をあとから設定する */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return unauthorized();
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return notFound();
  const body = await request.json().catch(() => ({}));
  const coords = parseCoords(body.lat, body.lng);
  if (!coords || coords === "invalid") return badRequest("lat と lng が必要です");
  const place = await locate(coords.lat, coords.lng);
  if (!(await updateLocation(id, coords.lat, coords.lng, place))) return notFound();
  return Response.json({ place });
}
