import type { ReactNode } from "react";
import { getCurrentAdmin } from "@/lib/auth";
import { getSiteProfile } from "@/lib/profile";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentAdmin();
  if (!user) {
    return <>{children}</>;
  }

  const profile = getSiteProfile();
  return (
    <AdminShell
      user={{
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: "admin",
      }}
      brandName={profile.brandName}
    >
      {children}
    </AdminShell>
  );
}
