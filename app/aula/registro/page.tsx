import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getSiteProfile } from "@/lib/profile";
import { StudentAuthForm } from "@/components/lms/StudentAuthForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Crear cuenta",
};

function sanitizeNext(raw?: string): string {
  if (!raw) return "/aula";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/aula";
  }
  return trimmed;
}

export default async function AulaRegistroPage({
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
  return <StudentAuthForm mode="register" brandName={profile.brandName} nextPath={safeNext} />;
}
