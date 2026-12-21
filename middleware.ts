import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE = "rv_session";

const INDEXABLE_ROOTS = new Set([
  "",
  "servicios",
  "cursos",
  "actividades",
  "bienestar",
  "agendar",
  "nosotros",
  "contacto",
  "privacidad",
  "robots.txt",
  "sitemap.xml",
]);

function applySecurityHeaders(response: NextResponse, pathname?: string): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (pathname) {
    const firstSeg = pathname.replace(/^\/+/, "").split("/")[0] ?? "";
    if (!INDEXABLE_ROOTS.has(firstSeg)) {
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
  }
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/_next/") || pathname.startsWith("/images/") || pathname === "/favicon.svg") {
    return NextResponse.next();
  }

  // Guardia rápida de borde para /admin (la verificación criptográfica contra BD corre en servidor)
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
    if (!hasCookie) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl), pathname);
    }
  }

  // Guardia rápida de borde para /aula (la verificación criptográfica y de inscripción corre en servidor)
  if (
    (pathname === "/aula" || pathname.startsWith("/aula/")) &&
    pathname !== "/aula/login" &&
    pathname !== "/aula/registro"
  ) {
    const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
    if (!hasCookie) {
      const loginUrl = new URL("/aula/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl), pathname);
    }
  }

  return applySecurityHeaders(NextResponse.next(), pathname);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
