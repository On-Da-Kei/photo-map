import { getSession } from "@/lib/auth/current";
import { locate } from "@/lib/geo/locate";
import { updateLocation } from "@/lib/photos/repo";
import { badRequest, notFound, parseCoords, unauthorized, UUID_RE } from "@/lib/photos/validate";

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
