import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import "./animations.css";
import { SiteChrome } from "@/components/SiteChrome";
import { clinic } from "@/lib/data";
import { getSiteSettings, getSiteVisualConfig } from "@/lib/content";
import { buildPublicNav } from "@/lib/site-visual-core";
import { getThemeTokens, themeToCssVars } from "@/lib/themes";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL("https://raizviva.mx"),
  icons: { icon: "/favicon.svg" },
  title: {
    default: clinic.fullName,
    template: `%s · ${clinic.name}`,
  },
  description: clinic.tagline,
  openGraph: {
    title: clinic.fullName,
    description: clinic.tagline,
    type: "website",
    locale: "es_MX",
    images: ["/images/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: clinic.fullName,
    description: clinic.tagline,
    images: ["/images/og.png"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = getThemeTokens();
  const visual = getSiteVisualConfig();
  const nav = buildPublicNav(visual);
  const social = getSiteSettings();
  const style = {
    ...themeToCssVars(theme),
    "--font-display": theme.font_display === "Fraunces" ? "var(--font-fraunces)" : theme.font_display,
    "--font-sans": theme.font_sans === "Inter" ? "var(--font-inter)" : theme.font_sans,
  } as React.CSSProperties;

  return (
    <html lang="es-MX" style={style} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('has-js');try{var t=localStorage.getItem('rv_theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}",
          }}
        />
      </head>
      <body className={`${fraunces.variable} ${inter.variable}`}>
        <SiteChrome nav={nav} social={social} visual={visual}>
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
