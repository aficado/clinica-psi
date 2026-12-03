import type { ReactNode } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getSessionProfile } from "@/lib/admin/session";
import { getSiteVisualConfig } from "@/lib/content";
import { AdminProvider } from "@/components/admin/AdminProvider";
import { ProfileProvider } from "@/components/admin/ProfileProvider";
import { AdminShell } from "@/components/admin/AdminShell";

const SESSION_COOKIE = "rv_admin_session";

export const metadata: Metadata = {
  title: "Panel de control",
  description: "Administración visual de la clínica.",
  robots: { index: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const profile = getSessionProfile(token);

  if (!profile) {
    return <>{children}</>;
  }

  const visual = getSiteVisualConfig();
  const showContentNav = visual.sections.aprende || visual.sections.gratis;

  return (
    <AdminProvider session={{ user: { id: profile.id, email: profile.email } }}>
      <AdminShell
        profile={profile}
        clinicName={visual.clinicName}
        showContentNav={showContentNav}
      />
      <ProfileProvider profile={profile}>
        <div className="min-h-screen px-4 pt-20 pb-10 sm:px-6 lg:pl-72 lg:pr-8 lg:pt-8">
          {children}
        </div>
      </ProfileProvider>
    </AdminProvider>
  );
}
