import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    default: "Aula",
    template: "%s · Aula",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AulaLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen overflow-x-clip bg-sand text-ink">{children}</div>;
}
