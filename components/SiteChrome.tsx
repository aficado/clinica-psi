"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppFloat } from "@/components/WhatsAppFloat";

export interface PublicChromeProfile {
  brandName: string;
  professionalName: string;
  professionalRole: string;
  tagline: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  contactEmail: string;
  address: string;
  city: string;
  hoursText: string;
  instagramUrl: string;
  facebookUrl: string;
  bookingEnabled: boolean;
}

export function SiteChrome({
  profile,
  children,
}: {
  profile: PublicChromeProfile;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isBareShell =
    (pathname?.startsWith("/admin") ?? false) || (pathname?.startsWith("/aula") ?? false);
  const hideStudentLogin =
    pathname === "/cursos" || (pathname?.startsWith("/cursos/") ?? false);
  const isHome = pathname === "/";

  if (isBareShell) {
    return <>{children}</>;
  }

  return (
    <div className="group flex min-h-screen flex-col overflow-x-clip bg-sand text-ink">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-sage focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Saltar al contenido
      </a>
      <div className="group-has-[[data-direct-access]]:hidden">
        <Header profile={profile} />
      </div>
      <main id="contenido" className={cn("flex-1", !isHome && "pt-24")}>
        {children}
      </main>
      <div className="group-has-[[data-direct-access]]:hidden">
        <Footer profile={profile} hideStudentLogin={hideStudentLogin} />
        <WhatsAppFloat profile={profile} />
      </div>
    </div>
  );
}
