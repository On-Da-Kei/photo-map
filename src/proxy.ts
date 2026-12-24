import { NextResponse, type NextRequest } from "next/server";
import { readSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { IS_DEMO } from "@/lib/demo/flag";

// 楽観的チェック。本当の認可は各 Route Handler の getSession() で行う
export async function proxy(request: NextRequest) {
  if (IS_DEMO) {
    // デモ版はログインも API も使わない（写真はブラウザの中だけ）
    const p = request.nextUrl.pathname;
    if (p === "/login" || p.startsWith("/login/") || p.startsWith("/api/")) {
      return new NextResponse("Not Found", { status: 404 });
    }
    return NextResponse.next();
  }
  const session = await readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = new URL("/login", request.url);
  url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!login|_next/static|_next/image|favicon.ico|icons/|topo/|manifest.webmanifest|apple-icon|sw.js).*)"],
};
