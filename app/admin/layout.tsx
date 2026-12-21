import type { ReactNode } from "react";
import { getCurrentAdmin } from "@/lib/auth";
import { countLmsStats } from "@/lib/lms";
import { getSiteProfile } from "@/lib/profile";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentAdmin();
  if (!user) {
    return <>{children}</>;
  }

  const profile = getSiteProfile();
  const lmsStats = countLmsStats();
  return (
    <AdminShell
      user={{
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: "admin",
      }}
      brandName={profile.brandName}
      pendingEnrollments={lmsStats.inscripcionesPendientes}
    >
      {children}
    </AdminShell>
  );
}
