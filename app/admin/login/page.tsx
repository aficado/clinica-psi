import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getSiteProfile } from "@/lib/profile";
import { AdminLoginForm } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/admin");
  }

  const profile = getSiteProfile();
  return <AdminLoginForm brandName={profile.brandName} />;
}
