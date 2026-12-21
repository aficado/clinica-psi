import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { getSiteProfile } from "@/lib/profile";
import { AdminLoginForm } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

function sanitizeNextPath(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/admin") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.startsWith("/admin/login")
  ) {
    return undefined;
  }
  return trimmed;
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const safeNext = sanitizeNextPath(typeof params.next === "string" ? params.next : undefined);

  const user = await getCurrentAdmin();
  if (user) {
    redirect(safeNext && safeNext !== "/admin" ? safeNext : "/admin/entrar");
  }

  const profile = getSiteProfile();
  return <AdminLoginForm brandName={profile.brandName} nextPath={safeNext} />;
}
