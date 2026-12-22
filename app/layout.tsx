import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Geist_Mono } from "next/font/google";
import { getSiteProfile } from "@/lib/profile";
import { SiteChrome } from "@/components/SiteChrome";
import "./globals.css";

export const dynamic = "force-dynamic";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument-sans",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  weight: ["400", "500"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f4ee" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1512" },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  const baseUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
    /\/$/,
    "",
  );
  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: `${profile.brandName} · ${profile.professionalName}`,
      template: `%s · ${profile.brandName}`,
    },
    description: profile.tagline || profile.heroSubtitle,
    icons: {
      icon: "/favicon.svg",
    },
    openGraph: {
      type: "website",
      locale: "es_MX",
      siteName: profile.brandName,
      title: profile.brandName,
      description: profile.tagline || profile.heroSubtitle,
    },
  };
}

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("rv_theme");if(t==="dark"){document.documentElement.classList.add("dark");}else if(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches){document.documentElement.classList.add("dark");}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const profile = getSiteProfile();

  return (
    <html
      lang="es-MX"
      className={`${instrumentSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-sand font-sans text-ink antialiased">
        <SiteChrome
          profile={{
            brandName: profile.brandName,
            professionalName: profile.professionalName,
            professionalRole: profile.professionalRole,
            tagline: profile.tagline,
            whatsappNumber: profile.whatsappNumber,
            whatsappDisplay: profile.whatsappDisplay,
            contactEmail: profile.contactEmail,
            address: profile.address,
            city: profile.city,
            hoursText: profile.hoursText,
            instagramUrl: profile.instagramUrl,
            facebookUrl: profile.facebookUrl,
            bookingEnabled: profile.bookingEnabled,
          }}
        >
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
