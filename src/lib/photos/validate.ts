export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// 高画質（長辺4032px・品質92%）の JPEG が収まる大きさ
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
// 動画は30秒まで。きれいモード（約8Mbps）でも収まる大きさ
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

/** 日本の範囲かどうかまでは見ない（地球上の座標として妥当か） */
export function parseCoords(lat: unknown, lng: unknown): { lat: number; lng: number } | null | "invalid" {
  if ((lat === null || lat === undefined || lat === "") && (lng === null || lng === undefined || lng === "")) return null;
  const la = Number(lat), ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) return "invalid";
  return { lat: la, lng: ln };
}

export const unauthorized = () => Response.json({ error: "unauthorized" }, { status: 401 });
export const badRequest = (error: string) => Response.json({ error }, { status: 400 });
export const notFound = () => Response.json({ error: "not found" }, { status: 404 });
