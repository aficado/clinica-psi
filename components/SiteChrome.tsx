"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { SiteSettings } from "@/lib/content";
import type { PublicNavLink, SiteVisualConfig } from "@/lib/site-visual-core";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { Reveal } from "./Reveal";
import { WhatsAppFloat } from "./WhatsAppFloat";

export function SiteChrome({
  nav,
  social,
  visual,
  children,
}: {
  nav: PublicNavLink[];
  social: SiteSettings;
  visual: SiteVisualConfig;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin") ?? false;

  return (
    <>
      {!isAdmin && (
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-sage focus:px-4 focus:py-2 focus:font-semibold focus:text-white"
        >
          Saltar al contenido principal
        </a>
      )}
      {!isAdmin && <Header nav={nav} visual={visual} />}
      <main id="main" className="min-h-screen">
        {children}
      </main>
      {!isAdmin && (
        <Reveal>
          <Footer nav={nav} social={social} visual={visual} />
        </Reveal>
      )}
      {!isAdmin && <WhatsAppFloat visual={visual} />}
    </>
  );
}
