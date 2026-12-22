import { getSession } from "@/lib/auth/current";
import { getStorage } from "@/lib/storage";
import { getPhotoKeys } from "@/lib/photos/repo";
import { notFound, unauthorized, UUID_RE } from "@/lib/photos/validate";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return unauthorized();
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return notFound();
  const keys = await getPhotoKeys(id);
  if (!keys) return notFound();
  const original = new URL(request.url).searchParams.get("v") === "original";
  const obj = await getStorage().get(original ? keys.originalKey : keys.filteredKey);
  if (!obj) return notFound();
  return new Response(new Uint8Array(obj.body), {
    headers: { "Content-Type": obj.contentType, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
