import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { readPublicConfig } from "./src/public/config";
import { tryCookie, validVisitorId } from "./src/public/cookie";
import {
  isPublicRequest,
  publicPathAllowed,
  takeCallSlot,
  tryLocation,
} from "./src/public/guard";

export const config = { matcher: "/:path*" };

export function proxy(request: NextRequest) {
  const {
    method,
    headers,
    nextUrl: { pathname },
  } = request;
  const forwarded = new Headers(headers);
  forwarded.delete("x-redah-public");
  const isPublic =
    process.env.REDAH_PUBLIC_OPEN !== "1" && isPublicRequest(headers);
  if (isPublic) {
    const settings = readPublicConfig();
    if (!publicPathAllowed(pathname, method, settings))
      return new NextResponse(null, { status: 404 });
    if (pathname === "/" && !settings.landing) {
      const location = tryLocation(headers);
      return location
        ? NextResponse.redirect(location)
        : new NextResponse(null, { status: 404 });
    }
    if (
      method === "POST" &&
      /^\/api\/call\/[^/]+\/session$/.test(pathname) &&
      !takeCallSlot(settings.max_calls_per_hour)
    )
      return new NextResponse(null, { status: 429 });
    forwarded.set("x-redah-public", "1");
  }

  if (
    pathname === "/try" &&
    method === "GET" &&
    !headers.has("next-router-prefetch") &&
    !validVisitorId(request.cookies.get(tryCookie)?.value)
  ) {
    const id = randomUUID();
    request.cookies.set(tryCookie, id);
    forwarded.set("cookie", request.cookies.toString());
    const response = NextResponse.next({ request: { headers: forwarded } });
    response.cookies.set(tryCookie, id, {
      path: "/try",
      httpOnly: true,
      sameSite: "lax",
      secure:
        headers.get("x-forwarded-proto") === "https" ||
        request.nextUrl.protocol === "https:",
    });
    return response;
  }

  return NextResponse.next({ request: { headers: forwarded } });
}
