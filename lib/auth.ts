import { cookies, headers } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  getUserFromSessionToken,
  type AuthUser,
} from "@/lib/auth-core";

export * from "@/lib/auth-core";

export async function getCurrentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  return getUserFromSessionToken(raw);
}

export async function getCurrentAdmin(): Promise<AuthUser | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await getCurrentAdmin();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireAuthenticatedUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function setSessionCookie(rawToken: string, expiresAt: number): Promise<void> {
  const store = await cookies();
  const hdrs = await headers();
  const forwardedProto = hdrs.get("x-forwarded-proto");
  const appUrl = process.env.APP_URL ?? "";
  const isHttps = forwardedProto === "https" || appUrl.startsWith("https://");

  store.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getClientIp(): Promise<string> {
  const hdrs = await headers();
  const fwd = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || hdrs.get("x-real-ip") || "local";
}
