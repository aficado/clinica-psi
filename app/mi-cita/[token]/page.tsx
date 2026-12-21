import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSiteProfile } from "@/lib/profile";
import { getAppointmentByToken } from "@/lib/schedule";
import { addDaysIso, todayIsoInTz } from "@/lib/tz";
import { Container } from "@/components/ui";
import { MiCitaClient } from "@/components/MiCitaClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mi cita",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function MiCitaPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const appointment = getAppointmentByToken(token);
  if (!appointment) notFound();

  const profile = getSiteProfile();
  const firstBookableIso = addDaysIso(todayIsoInTz(profile.timeZone), 1);
  const [initialYear, initialMonth] = firstBookableIso.split("-").map(Number);

  return (
    <Container className="py-10 sm:py-16">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
        <Link href="/" className="hover:text-sage">
          Volver al inicio
        </Link>
        <span>Gestión de cita</span>
      </div>

      <div className="max-w-3xl">
        <MiCitaClient
          appointment={appointment}
          brandName={profile.brandName}
          professionalName={profile.professionalName}
          timeZone={profile.timeZone}
          whatsappNumber={profile.whatsappNumber}
          address={profile.address}
          initialYear={initialYear}
          initialMonth={initialMonth}
        />
      </div>
    </Container>
  );
}
