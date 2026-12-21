import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Curso no disponible",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CursoDetailPage() {
  notFound();
}
