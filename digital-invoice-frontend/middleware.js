import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

// No fallback secret (earlier it was "dev-secret-change-me", which could accept a forged token)
const secret = process.env.JWT_SECRET;
const encodedKey = secret && secret.length >= 32 ? new TextEncoder().encode(secret) : null;

async function verify(token) {
  if (!encodedKey) return null;
  try {
    const { payload } = await jwtVerify(token, encodedKey, { algorithms: ["HS256"] });
    return payload;
  } catch {
    return null;
  }
}

// /signup is left "public" here on purpose — it does its own bootstrap /
// admin check server-side, because the very first admin account has to be
// created before anyone can log in at all.
const PUBLIC_PAGE_PATHS = ["/login", "/signup"];
const PUBLIC_API_PREFIXES = ["/api/auth"];

export async function middleware(request) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api");

  if (
    PUBLIC_PAGE_PATHS.includes(pathname) ||
    PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p))
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("token")?.value;
  const user = token ? await verify(token) : null;

  if (!user) {
    if (isApi) {
      return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
