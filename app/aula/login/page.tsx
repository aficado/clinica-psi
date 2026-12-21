import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getSiteProfile } from "@/lib/profile";
import { StudentAuthForm } from "@/components/lms/StudentAuthForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

function sanitizeNext(raw?: string): string {
  if (!raw) return "/aula";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/aula";
  }
  return trimmed;
}

export default async function AulaLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const safeNext = sanitizeNext(typeof next === "string" ? next : undefined);

  const user = await getCurrentUser();
  if (user) {
    redirect(safeNext);
  }

  const profile = getSiteProfile();
  return <StudentAuthForm mode="login" brandName={profile.brandName} nextPath={safeNext} />;
}
