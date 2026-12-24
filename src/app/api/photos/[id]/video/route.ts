import { getSession } from "@/lib/auth/current";
import { getStorage } from "@/lib/storage";
import { getVideoKey } from "@/lib/photos/repo";
import { parseRange } from "@/lib/photos/range";
import { notFound, unauthorized, UUID_RE } from "@/lib/photos/validate";

/** 動画を配信する。iPhone の Safari は Range（一部だけ）で取り寄せないと再生しないので 206 に対応する */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return unauthorized();
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return notFound();
  const key = await getVideoKey(id);
  if (!key) return notFound();
  const obj = await getStorage().get(key);
  if (!obj) return notFound();

  const size = obj.body.length;
  const common = { "Content-Type": obj.contentType, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=31536000, immutable" };
  const range = parseRange(request.headers.get("range"), size);
  if (range.kind === "invalid") {
    return new Response(null, { status: 416, headers: { ...common, "Content-Range": `bytes */${size}` } });
  }
  if (range.kind === "full") {
    return new Response(new Uint8Array(obj.body), { headers: { ...common, "Content-Length": String(size) } });
  }
  const part = obj.body.subarray(range.start, range.end + 1);
  return new Response(new Uint8Array(part), {
    status: 206,
    headers: { ...common, "Content-Length": String(part.length), "Content-Range": `bytes ${range.start}-${range.end}/${size}` },
  });
}
