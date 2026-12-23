import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge gate for protected pages. It only checks for the non-secret session marker cookie
 * (the credentials themselves are HTTP-only and validated by the API), so it is a fast
 * redirect for signed-out visitors, not an authorisation decision. Pages still verify the
 * session client-side and the API enforces every permission.
 */
const SESSION_COOKIES = ["__Host-tl_session", "tl_session"];

export function proxy(request: NextRequest) {
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  if (hasSession) return NextResponse.next();

  const login = new URL("/login", request.url);
  login.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(login);
}

// Not /race, /practice or /achievements: visitors may race and practise as guests (unsaved)
// and browse the reward gallery as a preview. A race's history and stored results do need a
// session (a guest's counts).
export const config = {
  matcher: [
    "/settings/:path*",
    "/analytics/:path*",
    "/admin/:path*",
    "/friends/:path*",
    "/race/history",
    "/race/results/:path*",
  ],
};
