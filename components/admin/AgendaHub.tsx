"use client";

import { useState } from "react";
import type { Professional, Service } from "@/lib/data";
import type { ProfessionalAdminView } from "@/lib/professionals";
import type { AppointmentView, ExceptionView, RuleView, YearDay } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { ScheduleManager } from "./ScheduleManager";
import { ProfessionalsManager } from "./ProfessionalsManager";
import { BookingSettings } from "./BookingSettings";

type AgendaTab = "citas" | "calendario" | "profesionales" | "politica";

/**
 * Módulo consolidado de Agenda (`/admin/horarios`):
 * une Citas, Calendario y bloqueos, Profesionales y horarios (fuente única),
 * y Política de citas en una sola pantalla con pestañas claras.
 */
export function AgendaHub({
  initialTab,
  isAdmin,
  rules,
  appointments,
  professionals,
  allProfessionals,
  services,
  year,
  month,
  proId,
  yearDays,
  exceptions,
  previews,
  bookingSettings,
}: {
  initialTab: AgendaTab;
  isAdmin: boolean;
  rules: RuleView[];
  appointments: AppointmentView[];
  professionals: Professional[];
  allProfessionals: ProfessionalAdminView[];
  services: Service[];
  year: number;
  month: number;
  proId: string;
  yearDays: YearDay[];
  exceptions: ExceptionView[];
  previews: Record<string, string>;
  bookingSettings: { cancelCutoffHours: number; bookingWindowDays: number; timeZone: string };
}) {
  const [tab, setTab] = useState<AgendaTab>(
    initialTab === "politica" && !isAdmin ? "citas" : initialTab,
  );
  const upcomingCount = appointments.filter((a) => a.status === "confirmada" && !a.isPast).length;

  const tabs: { key: AgendaTab; label: string }[] = [
    { key: "citas", label: `Citas (${upcomingCount})` },
    { key: "calendario", label: "Calendario y bloqueos" },
    { key: "profesionales", label: `Profesionales y horarios (${allProfessionals.length})` },
    ...(isAdmin ? [{ key: "politica" as const, label: "Política de citas" }] : []),
  ];

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Secciones de Agenda"
        className="flex flex-wrap gap-2 rounded-(--radius-card) border border-ink/10 bg-white p-3"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "min-h-11 rounded-(--radius-btn) px-4 py-2 text-sm font-semibold transition-colors",
              tab === t.key
                ? "bg-sage text-white"
                : "bg-mist/50 text-ink-soft hover:bg-mist hover:text-ink",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "citas" || tab === "calendario" ? (
        <ScheduleManager
          rules={rules}
          appointments={appointments}
          professionals={professionals}
          forcedTab={tab === "citas" ? "agenda" : "calendario"}
          year={year}
          month={month}
          proId={proId}
          yearDays={yearDays}
          exceptions={exceptions}
          previews={previews}
        />
      ) : null}

      {tab === "profesionales" ? (
        <ProfessionalsManager pros={allProfessionals} services={services} />
      ) : null}

      {tab === "politica" && isAdmin ? <BookingSettings initial={bookingSettings} /> : null}
    </div>
  );
}
