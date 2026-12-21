"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  adminAddExceptionAction,
  adminCancelAppointmentAction,
  adminCompleteAppointmentAction,
  adminDeleteExceptionAction,
  adminFreeDayAction,
  adminSavePolicyAction,
  adminSaveRuleAction,
} from "@/lib/actions";
import type {
  AdminEmailLog,
  AppointmentView,
  AvailabilityRule,
  DateException,
  ExceptionKind,
} from "@/lib/schedule";
import { Icon } from "@/components/ui";
import { dowOfIso, lastDayOfMonth } from "@/lib/tz";
import { cn, modalityLabel, timeLabel } from "@/lib/utils";

type TabId = "citas" | "calendario" | "horario" | "politica";

export interface PolicyDraft {
  bookingEnabled: boolean;
  bookingWindowDays: number;
  cancelCutoffHours: number;
  timeZone: string;
  notifyEmail: string;
}

const WEEKDAY_NAMES: Record<number, string> = {
  0: "Domingo",
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
};

const WEEKDAY_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const TIME_ZONE_OPTIONS = [
  "America/Mexico_City",
  "America/Cancun",
  "America/Merida",
  "America/Monterrey",
  "America/Mazatlan",
  "America/Hermosillo",
  "America/Tijuana",
  "America/Bogota",
  "America/Lima",
  "America/Santiago",
  "America/Argentina/Buenos_Aires",
  "Europe/Madrid",
  "UTC",
];

function kindLabel(kind: ExceptionKind): string {
  if (kind === "vacaciones") return "Vacaciones";
  if (kind === "festivo") return "Día festivo";
  return "Bloqueo";
}

function statusLabel(status: AppointmentView["status"]): string {
  if (status === "confirmada") return "Confirmada";
  if (status === "completada") return "Completada";
  return "Cancelada";
}

function formatLogTime(ms: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      timeZone,
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString("es-MX");
  }
}

export function AgendaManager({
  appointments,
  rules,
  exceptions,
  emailLogs,
  todayIso,
  policy,
}: {
  appointments: AppointmentView[];
  rules: AvailabilityRule[];
  exceptions: DateException[];
  emailLogs: AdminEmailLog[];
  todayIso: string;
  policy: PolicyDraft;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("citas");
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function notify(kind: "ok" | "error", text: string) {
    setFeedback({ kind, text });
  }

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "citas", label: "Citas" },
    { id: "calendario", label: "Calendario y bloqueos" },
    { id: "horario", label: "Horario semanal" },
    { id: "politica", label: "Política y avisos" },
  ];

  return (
    <div className="space-y-6">
      {/* Navegación por pestañas */}
      <div className="overflow-x-auto border-b border-ink/10">
        <div role="tablist" aria-label="Secciones de agenda" className="flex min-w-max gap-1">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFeedback(null);
                  setTab(t.id);
                }}
                className={cn(
                  "relative whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "text-ink"
                    : "text-ink-soft hover:text-ink",
                )}
              >
                {t.label}
                {active ? (
                  <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-sage" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm",
            feedback.kind === "ok"
              ? "border-sage/30 bg-mist/60 text-ink"
              : "border-terracotta/40 bg-terracotta/10 text-ink",
          )}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs text-ink-soft hover:text-ink"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      {tab === "citas" ? (
        <AppointmentsTab
          appointments={appointments}
          onNotify={notify}
          onRefresh={() => router.refresh()}
        />
      ) : null}

      {tab === "calendario" ? (
        <CalendarTab
          appointments={appointments}
          rules={rules}
          exceptions={exceptions}
          emailLogs={emailLogs}
          todayIso={todayIso}
          timeZone={policy.timeZone}
          onNotify={notify}
          onRefresh={() => router.refresh()}
        />
      ) : null}

      {tab === "horario" ? (
        <WeeklyRulesTab
          rules={rules}
          onNotify={notify}
          onRefresh={() => router.refresh()}
        />
      ) : null}

      {tab === "politica" ? (
        <PolicyTab
          policy={policy}
          onNotify={notify}
          onRefresh={() => router.refresh()}
        />
      ) : null}
    </div>
  );
}

// ============================================================
// Pestaña 1: Citas
// ============================================================

function AppointmentsTab({
  appointments,
  onNotify,
  onRefresh,
}: {
  appointments: AppointmentView[];
  onNotify: (kind: "ok" | "error", text: string) => void;
  onRefresh: () => void;
}) {
  const [filter, setFilter] = useState<"proximas" | "pasadas" | "todas">("proximas");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmCancelToken, setConfirmCancelToken] = useState<string | null>(null);

  const upcoming = useMemo(
    () => appointments.filter((a) => !a.isPast && a.status === "confirmada"),
    [appointments],
  );
  const past = useMemo(
    () =>
      appointments
        .filter((a) => a.isPast || a.status !== "confirmada")
        .slice()
        .sort((a, b) => b.startMs - a.startMs),
    [appointments],
  );

  const visible =
    filter === "proximas"
      ? upcoming
      : filter === "pasadas"
        ? past
        : [...upcoming, ...past];

  async function handleComplete(id: number) {
    setBusyKey(`complete-${id}`);
    try {
      const res = await adminCompleteAppointmentAction(id);
      if (!res.ok) {
        onNotify("error", res.error);
      } else {
        onNotify("ok", "Cita marcada como completada.");
        onRefresh();
      }
    } catch {
      onNotify("error", "No se pudo actualizar la cita.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCancel(token: string) {
    setBusyKey(`cancel-${token}`);
    try {
      const res = await adminCancelAppointmentAction(token);
      if (!res.ok) {
        onNotify("error", res.error);
      } else {
        setConfirmCancelToken(null);
        onNotify("ok", "Cita cancelada correctamente.");
        onRefresh();
      }
    } catch {
      onNotify("error", "No se pudo cancelar la cita.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-ink/10 bg-white p-1">
          {[
            { id: "proximas" as const, label: `Próximas (${upcoming.length})` },
            { id: "pasadas" as const, label: `Historial (${past.length})` },
            { id: "todas" as const, label: `Todas (${appointments.length})` },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium tabular-nums transition-colors",
                filter === opt.id
                  ? "bg-mist text-ink"
                  : "text-ink-soft hover:text-ink",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-ink/10 bg-white px-5 py-10 text-center text-sm text-ink-soft">
          {filter === "proximas"
            ? "No hay citas próximas confirmadas."
            : "No hay citas en esta vista."}
        </div>
      ) : (
        <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-white">
          {visible.map((appt) => {
            const isConfirming = confirmCancelToken === appt.token;
            return (
              <div
                key={appt.id}
                className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium tabular-nums text-ink">
                      {appt.dateIso} · {timeLabel(appt.hour)}
                    </span>
                    <span className="text-xs text-ink-soft tabular-nums">
                      ({appt.durationMin} min)
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-medium",
                        appt.status === "confirmada" && "bg-mist text-sage-dark",
                        appt.status === "completada" && "bg-sand text-ink-soft",
                        appt.status === "cancelada" && "bg-terracotta/15 text-terracotta-dark",
                      )}
                    >
                      {statusLabel(appt.status)}
                    </span>
                  </div>

                  <p className="text-sm font-medium text-ink">
                    {appt.patientName} · <span className="font-normal text-ink-soft">{appt.serviceName}</span>
                  </p>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
                    <span>{modalityLabel(appt.modality)}</span>
                    <span className="break-all">{appt.patientEmail}</span>
                    {appt.patientPhone ? <span className="tabular-nums">{appt.patientPhone}</span> : null}
                  </div>

                  {appt.note ? (
                    <p className="rounded-lg bg-sand/60 px-3 py-2 text-xs text-ink-soft">
                      {appt.note}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
                  <Link
                    href={`/mi-cita/${appt.token}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="no-underline inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                  >
                    Ver ficha
                  </Link>

                  {appt.status === "confirmada" ? (
                    <>
                      <button
                        type="button"
                        disabled={busyKey === `complete-${appt.id}`}
                        onClick={() => handleComplete(appt.id)}
                        className="inline-flex h-8 items-center rounded-lg bg-sage px-3 text-xs font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                      >
                        {busyKey === `complete-${appt.id}` ? "Guardando…" : "Completar"}
                      </button>

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey === `cancel-${appt.token}`}
                            onClick={() => handleCancel(appt.token)}
                            className="inline-flex h-8 items-center rounded-lg bg-terracotta px-3 text-xs font-medium text-white transition-colors hover:bg-terracotta-dark disabled:opacity-60"
                          >
                            {busyKey === `cancel-${appt.token}` ? "Cancelando…" : "Confirmar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelToken(null)}
                            className="inline-flex h-8 items-center rounded-lg px-2 text-xs text-ink-soft hover:text-ink"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelToken(appt.token)}
                          className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                        >
                          Cancelar
                        </button>
                      )}
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Pestaña 2: Calendario y bloqueos
// ============================================================

function CalendarTab({
  appointments,
  rules,
  exceptions,
  emailLogs,
  todayIso,
  timeZone,
  onNotify,
  onRefresh,
}: {
  appointments: AppointmentView[];
  rules: AvailabilityRule[];
  exceptions: DateException[];
  emailLogs: AdminEmailLog[];
  todayIso: string;
  timeZone: string;
  onNotify: (kind: "ok" | "error", text: string) => void;
  onRefresh: () => void;
}) {
  const [initYear, initMonth] = todayIso.split("-").map(Number);
  const [year, setYear] = useState(initYear);
  const [month, setMonth] = useState(initMonth);
  const [selectedIso, setSelectedIso] = useState(todayIso);

  // Form del día seleccionado
  const [dayMode, setDayMode] = useState<"full" | "hours">("full");
  const [dayKind, setDayKind] = useState<ExceptionKind>("bloqueo");
  const [dayStartHour, setDayStartHour] = useState(9);
  const [dayEndHour, setDayEndHour] = useState(12);
  const [dayNote, setDayNote] = useState("");
  const [savingDay, setSavingDay] = useState(false);

  // Form de rango
  const [rangeFrom, setRangeFrom] = useState(todayIso);
  const [rangeTo, setRangeTo] = useState(todayIso);
  const [rangeKind, setRangeKind] = useState<ExceptionKind>("vacaciones");
  const [rangeNote, setRangeNote] = useState("");
  const [rangeMode, setRangeMode] = useState<"full" | "hours">("full");
  const [rangeStartHour, setRangeStartHour] = useState(9);
  const [rangeEndHour, setRangeEndHour] = useState(18);
  const [savingRange, setSavingRange] = useState(false);

  const [busyId, setBusyId] = useState<number | null>(null);

  const rulesByDow = useMemo(() => {
    const map = new Map<number, AvailabilityRule>();
    for (const r of rules) map.set(r.dayOfWeek, r);
    return map;
  }, [rules]);

  const confirmedByDate = useMemo(() => {
    const map = new Map<string, AppointmentView[]>();
    for (const a of appointments) {
      if (a.status !== "confirmada") continue;
      const list = map.get(a.dateIso) ?? [];
      list.push(a);
      map.set(a.dateIso, list);
    }
    return map;
  }, [appointments]);

  const daysInMonth = lastDayOfMonth(year, month);
  const firstIso = `${year}-${String(month).padStart(2, "0")}-01`;
  // Lunes = 0 ... Domingo = 6
  const leadingBlanks = (dowOfIso(firstIso) + 6) % 7;

  const selectedRule = rulesByDow.get(dowOfIso(selectedIso));
  const selectedExceptions = exceptions.filter(
    (ex) => ex.dateFrom <= selectedIso && ex.dateTo >= selectedIso,
  );
  const selectedAppts = confirmedByDate.get(selectedIso) ?? [];

  function prevMonth() {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  async function handleBlockDay(e: React.FormEvent) {
    e.preventDefault();
    setSavingDay(true);
    try {
      const res = await adminAddExceptionAction({
        dateFrom: selectedIso,
        dateTo: selectedIso,
        kind: dayKind,
        note: dayNote,
        startHour: dayMode === "hours" ? dayStartHour : null,
        endHour: dayMode === "hours" ? dayEndHour : null,
      });
      if (!res.ok) {
        onNotify("error", res.error);
      } else {
        setDayNote("");
        onNotify("ok", `Bloqueo guardado para ${selectedIso}.`);
        onRefresh();
      }
    } catch {
      onNotify("error", "No se pudo guardar el bloqueo.");
    } finally {
      setSavingDay(false);
    }
  }

  async function handleFreeDay() {
    setSavingDay(true);
    try {
      const res = await adminFreeDayAction(selectedIso);
      if (!res.ok) {
        onNotify("error", res.error);
      } else {
        onNotify("ok", `Día ${selectedIso} liberado.`);
        onRefresh();
      }
    } catch {
      onNotify("error", "No se pudo liberar el día.");
    } finally {
      setSavingDay(false);
    }
  }

  async function handleAddRange(e: React.FormEvent) {
    e.preventDefault();
    setSavingRange(true);
    try {
      const res = await adminAddExceptionAction({
        dateFrom: rangeFrom,
        dateTo: rangeTo,
        kind: rangeKind,
        note: rangeNote,
        startHour: rangeMode === "hours" ? rangeStartHour : null,
        endHour: rangeMode === "hours" ? rangeEndHour : null,
      });
      if (!res.ok) {
        onNotify("error", res.error);
      } else {
        setRangeNote("");
        onNotify("ok", `Bloqueo guardado del ${rangeFrom} al ${rangeTo}.`);
        onRefresh();
      }
    } catch {
      onNotify("error", "No se pudo crear el bloqueo de rango.");
    } finally {
      setSavingRange(false);
    }
  }

  async function handleDeleteException(id: number) {
    setBusyId(id);
    try {
      const res = await adminDeleteExceptionAction(id);
      if (!res.ok) {
        onNotify("error", res.error);
      } else {
        onNotify("ok", "Bloqueo eliminado.");
        onRefresh();
      }
    } catch {
      onNotify("error", "No se pudo eliminar el bloqueo.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Calendario mensual (1 mes a la vez) */}
        <section className="rounded-xl border border-ink/10 bg-white p-4 sm:p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-medium text-ink">
              {MONTH_NAMES[month - 1]} {year}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Mes anterior"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/10 bg-white text-ink-soft transition-colors hover:bg-sand hover:text-ink"
              >
                <Icon name="chevronLeft" />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Mes siguiente"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/10 bg-white text-ink-soft transition-colors hover:bg-sand hover:text-ink"
              >
                <Icon name="chevronRight" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-ink-soft">
            {WEEKDAY_SHORT.map((d) => (
              <div key={d} className="py-1.5 font-medium">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} className="h-11 sm:h-12" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const dayNum = i + 1;
              const iso = `${year}-${String(month).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
              const rule = rulesByDow.get(dowOfIso(iso));
              const covering = exceptions.filter((ex) => ex.dateFrom <= iso && ex.dateTo >= iso);
              const fullBlocked = covering.some((ex) => ex.startHour === null || ex.endHour === null);
              const partialBlocked = !fullBlocked && covering.length > 0;
              const apptCount = confirmedByDate.get(iso)?.length ?? 0;
              const isSelected = iso === selectedIso;
              const isToday = iso === todayIso;
              const closedByRule = !rule || !rule.active;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedIso(iso)}
                  aria-pressed={isSelected}
                  className={cn(
                    "relative flex h-11 flex-col items-center justify-center rounded-lg border text-xs tabular-nums transition-colors sm:h-12",
                    isSelected
                      ? "border-sage bg-sage text-white"
                      : fullBlocked
                        ? "border-terracotta/30 bg-terracotta/10 text-ink hover:border-terracotta/60"
                        : partialBlocked
                          ? "border-ink/15 bg-sand/70 text-ink hover:border-sage/50"
                          : closedByRule
                            ? "border-transparent bg-sand/40 text-ink-soft hover:border-ink/15"
                            : "border-ink/10 bg-white text-ink hover:border-sage/50",
                  )}
                >
                  <span className={cn("font-medium", isToday && !isSelected && "underline underline-offset-2")}>
                    {dayNum}
                  </span>
                  <div className="mt-0.5 flex items-center gap-1">
                    {apptCount > 0 ? (
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isSelected ? "bg-white" : "bg-sage",
                        )}
                      />
                    ) : null}
                    {partialBlocked ? (
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isSelected ? "bg-white/80" : "bg-terracotta",
                        )}
                      />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-ink/10 pt-3 text-xs text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sage" /> Con citas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-terracotta/40 bg-terracotta/15" /> Día bloqueado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-terracotta" /> Bloqueo parcial
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sand/70 border border-ink/10" /> Sin atención habitual
            </span>
          </div>
        </section>

        {/* Panel del día seleccionado */}
        <section className="space-y-4 rounded-xl border border-ink/10 bg-white p-4 sm:p-5 lg:col-span-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-medium tabular-nums text-ink">{selectedIso}</h2>
              <p className="text-xs text-ink-soft">
                {WEEKDAY_NAMES[dowOfIso(selectedIso)]} ·{" "}
                {selectedRule?.active
                  ? `Horario base ${timeLabel(selectedRule.openHour)}–${timeLabel(selectedRule.closeHour)} (inclusivo)`
                  : "Cerrado en horario semanal"}
              </p>
            </div>
            {selectedExceptions.length > 0 ? (
              <button
                type="button"
                disabled={savingDay}
                onClick={handleFreeDay}
                className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-mist disabled:opacity-60"
              >
                Liberar día
              </button>
            ) : null}
          </div>

          {selectedAppts.length > 0 ? (
            <div className="rounded-lg border border-ink/10 bg-sand/40 p-3 text-xs space-y-1">
              <p className="font-medium text-ink">Citas confirmadas ({selectedAppts.length})</p>
              {selectedAppts.map((a) => (
                <p key={a.id} className="tabular-nums text-ink-soft">
                  {timeLabel(a.hour)} · {a.patientName} ({a.serviceName})
                </p>
              ))}
            </div>
          ) : null}

          {selectedExceptions.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink">Bloqueos en esta fecha</p>
              {selectedExceptions.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-terracotta/30 bg-terracotta/10 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-ink">
                      {kindLabel(ex.kind)} ·{" "}
                      {ex.startHour !== null && ex.endHour !== null
                        ? `${timeLabel(ex.startHour)}–${timeLabel(ex.endHour)}`
                        : "Día completo"}
                    </p>
                    {ex.dateFrom !== ex.dateTo ? (
                      <p className="tabular-nums text-ink-soft">
                        Rango: {ex.dateFrom} a {ex.dateTo}
                      </p>
                    ) : null}
                    {ex.note ? <p className="text-ink-soft">{ex.note}</p> : null}
                  </div>
                  <button
                    type="button"
                    disabled={busyId === ex.id}
                    onClick={() => handleDeleteException(ex.id)}
                    className="shrink-0 text-ink-soft hover:text-terracotta-dark"
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <form onSubmit={handleBlockDay} className="space-y-3 border-t border-ink/10 pt-4">
            <p className="text-sm font-medium text-ink">Bloquear este día o una franja</p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDayMode("full")}
                className={cn(
                  "h-9 rounded-lg border text-xs font-medium transition-colors",
                  dayMode === "full"
                    ? "border-sage bg-mist text-ink"
                    : "border-ink/15 bg-white text-ink-soft hover:text-ink",
                )}
              >
                Día completo
              </button>
              <button
                type="button"
                onClick={() => setDayMode("hours")}
                className={cn(
                  "h-9 rounded-lg border text-xs font-medium transition-colors",
                  dayMode === "hours"
                    ? "border-sage bg-mist text-ink"
                    : "border-ink/15 bg-white text-ink-soft hover:text-ink",
                )}
              >
                Rango de horas
              </button>
            </div>

            {dayMode === "hours" ? (
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-ink-soft">
                  Desde (inclusivo)
                  <select
                    value={dayStartHour}
                    onChange={(e) => setDayStartHour(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {timeLabel(h)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-ink-soft">
                  Hasta (inclusivo)
                  <select
                    value={dayEndHour}
                    onChange={(e) => setDayEndHour(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {timeLabel(h)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : null}

            <label className="block text-xs text-ink-soft">
              Motivo público
              <select
                value={dayKind}
                onChange={(e) => setDayKind(e.target.value as ExceptionKind)}
                className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm text-ink focus:border-sage focus:outline-none"
              >
                <option value="bloqueo">Bloqueo</option>
                <option value="festivo">Día festivo</option>
                <option value="vacaciones">Vacaciones</option>
              </select>
            </label>

            <label className="block text-xs text-ink-soft">
              Nota privada (solo visible en el panel)
              <input
                type="text"
                value={dayNote}
                onChange={(e) => setDayNote(e.target.value)}
                maxLength={300}
                placeholder="Ej. Congreso o asunto personal"
                className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={savingDay}
              className="flex h-9 w-full items-center justify-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
            >
              {savingDay ? "Guardando…" : "Guardar bloqueo"}
            </button>
          </form>
        </section>
      </div>

      {/* Formulario de bloqueo por rango */}
      <section className="rounded-xl border border-ink/10 bg-white p-4 sm:p-5">
        <h2 className="font-display text-lg font-medium text-ink">Bloquear rango de fechas</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Útil para vacaciones, días festivos o cierres de varios días. Las notas nunca se muestran al público.
        </p>

        <form onSubmit={handleAddRange} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs text-ink-soft">
            Desde
            <input
              type="date"
              required
              value={rangeFrom}
              onChange={(e) => setRangeFrom(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
            />
          </label>
          <label className="text-xs text-ink-soft">
            Hasta
            <input
              type="date"
              required
              value={rangeTo}
              onChange={(e) => setRangeTo(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
            />
          </label>
          <label className="text-xs text-ink-soft">
            Tipo
            <select
              value={rangeKind}
              onChange={(e) => setRangeKind(e.target.value as ExceptionKind)}
              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm text-ink focus:border-sage focus:outline-none"
            >
              <option value="vacaciones">Vacaciones</option>
              <option value="festivo">Día festivo</option>
              <option value="bloqueo">Bloqueo</option>
            </select>
          </label>
          <label className="text-xs text-ink-soft">
            Alcance
            <select
              value={rangeMode}
              onChange={(e) => setRangeMode(e.target.value as "full" | "hours")}
              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm text-ink focus:border-sage focus:outline-none"
            >
              <option value="full">Días completos</option>
              <option value="hours">Misma franja horaria</option>
            </select>
          </label>

          {rangeMode === "hours" ? (
            <>
              <label className="text-xs text-ink-soft">
                Hora inicial
                <select
                  value={rangeStartHour}
                  onChange={(e) => setRangeStartHour(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {timeLabel(h)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-ink-soft">
                Hora final (inclusiva)
                <select
                  value={rangeEndHour}
                  onChange={(e) => setRangeEndHour(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {timeLabel(h)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}

          <label className={cn("text-xs text-ink-soft", rangeMode === "full" ? "sm:col-span-2 lg:col-span-3" : "sm:col-span-2")}>
            Nota privada
            <input
              type="text"
              value={rangeNote}
              onChange={(e) => setRangeNote(e.target.value)}
              maxLength={300}
              placeholder="Solo visible en este panel"
              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
            />
          </label>

          <div className={cn("flex items-end", rangeMode === "hours" && "lg:col-span-4 lg:justify-end")}>
            <button
              type="submit"
              disabled={savingRange}
              className="flex h-9 w-full items-center justify-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60 lg:w-auto"
            >
              {savingRange ? "Guardando…" : "Agregar rango"}
            </button>
          </div>
        </form>
      </section>

      {/* Lista de bloqueos activos/registrados */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-medium text-ink">
          Bloqueos registrados ({exceptions.length})
        </h2>
        <div className="overflow-hidden rounded-xl border border-ink/10 bg-white">
          {exceptions.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-ink-soft">
              No hay bloqueos ni excepciones registradas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="border-b border-ink/10 bg-sand/50 text-xs text-ink-soft">
                  <tr>
                    <th className="px-4 py-3 font-medium">Fechas</th>
                    <th className="px-4 py-3 font-medium">Franja</th>
                    <th className="px-4 py-3 font-medium">Tipo</th>
                    <th className="px-4 py-3 font-medium">Nota privada</th>
                    <th className="px-4 py-3 text-right font-medium">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {exceptions.map((ex) => (
                    <tr key={ex.id} className={cn(ex.dateTo < todayIso && "opacity-60")}>
                      <td className="px-4 py-3 tabular-nums text-ink">
                        {ex.dateFrom === ex.dateTo ? ex.dateFrom : `${ex.dateFrom} → ${ex.dateTo}`}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-ink-soft">
                        {ex.startHour !== null && ex.endHour !== null
                          ? `${timeLabel(ex.startHour)}–${timeLabel(ex.endHour)}`
                          : "Día completo"}
                      </td>
                      <td className="px-4 py-3 text-ink-soft">{kindLabel(ex.kind)}</td>
                      <td className="px-4 py-3 text-ink-soft">{ex.note || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={busyId === ex.id}
                          onClick={() => handleDeleteException(ex.id)}
                          className="text-xs font-medium text-ink-soft hover:text-terracotta-dark disabled:opacity-50"
                        >
                          {busyId === ex.id ? "Eliminando…" : "Eliminar"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Registro reciente de avisos por correo */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-medium text-ink">
          Avisos recientes por correo
        </h2>
        <div className="overflow-hidden rounded-xl border border-ink/10 bg-white">
          {emailLogs.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-ink-soft">
              Aún no se han generado avisos de nuevas citas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-ink/10 bg-sand/50 text-ink-soft">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Fecha</th>
                    <th className="px-4 py-2.5 font-medium">Destinatario</th>
                    <th className="px-4 py-2.5 font-medium">Asunto</th>
                    <th className="px-4 py-2.5 font-medium">Estado</th>
                    <th className="px-4 py-2.5 font-medium">Proveedor / detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {emailLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-2.5 tabular-nums text-ink-soft whitespace-nowrap">
                        {formatLogTime(log.createdAt, timeZone)}
                      </td>
                      <td className="px-4 py-2.5 text-ink">{log.toEmail}</td>
                      <td className="px-4 py-2.5 text-ink-soft">{log.subject}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 font-medium",
                            log.sentAt
                              ? "bg-mist text-sage-dark"
                              : "bg-sand text-ink-soft",
                          )}
                        >
                          {log.sentAt ? "Enviado" : "Pendiente"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-ink-soft">
                        {log.provider || "—"}
                        {log.detail ? ` · ${log.detail}` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

// ============================================================
// Pestaña 3: Horario semanal
// ============================================================

function WeeklyRulesTab({
  rules,
  onNotify,
  onRefresh,
}: {
  rules: AvailabilityRule[];
  onNotify: (kind: "ok" | "error", text: string) => void;
  onRefresh: () => void;
}) {
  const initialMap = useMemo(() => {
    const map: Record<number, AvailabilityRule> = {};
    for (const r of rules) map[r.dayOfWeek] = r;
    for (const dow of WEEKDAY_ORDER) {
      if (!map[dow]) {
        map[dow] = { dayOfWeek: dow, openHour: 9, closeHour: 18, active: dow !== 0 };
      }
    }
    return map;
  }, [rules]);

  const [drafts, setDrafts] = useState<Record<number, AvailabilityRule>>(initialMap);
  const [savingDow, setSavingDow] = useState<number | null>(null);

  function updateDraft(dow: number, patch: Partial<AvailabilityRule>) {
    setDrafts((prev) => ({
      ...prev,
      [dow]: { ...prev[dow], ...patch },
    }));
  }

  async function saveDay(dow: number) {
    const rule = drafts[dow];
    setSavingDow(dow);
    try {
      const res = await adminSaveRuleAction({
        dayOfWeek: dow,
        openHour: rule.openHour,
        closeHour: rule.closeHour,
        active: rule.active,
      });
      if (!res.ok) {
        onNotify("error", res.error);
      } else {
        onNotify("ok", `Horario de ${WEEKDAY_NAMES[dow].toLowerCase()} guardado.`);
        onRefresh();
      }
    } catch {
      onNotify("error", "No se pudo guardar el horario.");
    } finally {
      setSavingDow(null);
    }
  }

  return (
    <section className="rounded-xl border border-ink/10 bg-white">
      <div className="border-b border-ink/10 px-4 py-4 sm:px-5">
        <h2 className="font-display text-lg font-medium text-ink">Horario semanal habitual</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Las horas son inclusivas: si cierras a las 19:00, el último inicio ofrecido es 19:00.
        </p>
      </div>

      <div className="divide-y divide-ink/10">
        {WEEKDAY_ORDER.map((dow) => {
          const r = drafts[dow];
          return (
            <div
              key={dow}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="flex min-w-0 items-center gap-3 sm:w-44">
                <label className="relative inline-flex cursor-pointer items-center">
                  <input
                    type="checkbox"
                    checked={r.active}
                    onChange={(e) => updateDraft(dow, { active: e.target.checked })}
                    className="peer sr-only"
                    aria-label={`Atender ${WEEKDAY_NAMES[dow]}`}
                  />
                  <span className="h-5 w-9 rounded-full border border-ink/15 bg-sand transition-colors peer-checked:border-sage peer-checked:bg-sage" />
                  <span className="pointer-events-none absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-4" />
                </label>
                <span className={cn("text-sm font-medium", r.active ? "text-ink" : "text-ink-soft")}>
                  {WEEKDAY_NAMES[dow]}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:flex-1 sm:justify-center">
                <label className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
                  Abre
                  <select
                    disabled={!r.active}
                    value={r.openHour}
                    onChange={(e) => updateDraft(dow, { openHour: Number(e.target.value) })}
                    className="h-9 rounded-lg border border-ink/15 bg-white px-2.5 text-sm tabular-nums text-ink disabled:opacity-50 focus:border-sage focus:outline-none"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {timeLabel(h)}
                      </option>
                    ))}
                  </select>
                </label>

                <span className="text-xs text-ink-soft">a</span>

                <label className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
                  Cierra
                  <select
                    disabled={!r.active}
                    value={r.closeHour}
                    onChange={(e) => updateDraft(dow, { closeHour: Number(e.target.value) })}
                    className="h-9 rounded-lg border border-ink/15 bg-white px-2.5 text-sm tabular-nums text-ink disabled:opacity-50 focus:border-sage focus:outline-none"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {timeLabel(h)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="sm:w-28 sm:text-right">
                <button
                  type="button"
                  disabled={savingDow === dow}
                  onClick={() => saveDay(dow)}
                  className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-mist disabled:opacity-60 sm:w-auto"
                >
                  {savingDow === dow ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ============================================================
// Pestaña 4: Política y avisos
// ============================================================

function PolicyTab({
  policy,
  onNotify,
  onRefresh,
}: {
  policy: PolicyDraft;
  onNotify: (kind: "ok" | "error", text: string) => void;
  onRefresh: () => void;
}) {
  const [draft, setDraft] = useState<PolicyDraft>(policy);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminSavePolicyAction(draft);
      if (!res.ok) {
        onNotify("error", res.error);
      } else {
        onNotify("ok", "Política de reservas y avisos actualizada.");
        onRefresh();
      }
    } catch {
      onNotify("error", "No se pudo guardar la política.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl rounded-xl border border-ink/10 bg-white p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="font-display text-lg font-medium text-ink">Política y avisos</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Controla la ventana de reserva, el plazo para cambios y el correo que recibe avisos de nuevas citas.
        </p>
      </div>

      <label className="flex items-start gap-3 rounded-lg border border-ink/10 bg-sand/40 p-3.5 cursor-pointer">
        <input
          type="checkbox"
          checked={draft.bookingEnabled}
          onChange={(e) => setDraft((d) => ({ ...d, bookingEnabled: e.target.checked }))}
          className="mt-0.5 h-4 w-4 rounded border-ink/25 accent-sage"
        />
        <span className="text-sm">
          <span className="block font-medium text-ink">Agenda en línea habilitada</span>
          <span className="block text-xs text-ink-soft">
            Si la desactivas, los visitantes no podrán crear nuevas reservas desde el sitio.
          </span>
        </span>
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-ink">Ventana de reserva (días)</span>
          <input
            type="number"
            min={7}
            max={365}
            required
            value={draft.bookingWindowDays}
            onChange={(e) =>
              setDraft((d) => ({ ...d, bookingWindowDays: Number(e.target.value) || 7 }))
            }
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
          />
          <span className="mt-1 block text-xs text-ink-soft">Entre 7 y 365 días hacia adelante.</span>
        </label>

        <label className="block text-sm">
          <span className="font-medium text-ink">Anticipación para cambios (horas)</span>
          <input
            type="number"
            min={1}
            max={168}
            required
            value={draft.cancelCutoffHours}
            onChange={(e) =>
              setDraft((d) => ({ ...d, cancelCutoffHours: Number(e.target.value) || 1 }))
            }
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
          />
          <span className="mt-1 block text-xs text-ink-soft">
            Límite para cancelar o reprogramar desde /mi-cita.
          </span>
        </label>
      </div>

      <label className="block text-sm">
        <span className="font-medium text-ink">Zona horaria (IANA)</span>
        <input
          type="text"
          list="rv-tz-options"
          required
          value={draft.timeZone}
          onChange={(e) => setDraft((d) => ({ ...d, timeZone: e.target.value }))}
          className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
        />
        <datalist id="rv-tz-options">
          {TIME_ZONE_OPTIONS.map((tz) => (
            <option key={tz} value={tz} />
          ))}
        </datalist>
      </label>

      <label className="block text-sm">
        <span className="font-medium text-ink">Correo para avisos de nuevas citas</span>
        <input
          type="email"
          value={draft.notifyEmail}
          onChange={(e) => setDraft((d) => ({ ...d, notifyEmail: e.target.value }))}
          placeholder="agenda@consultorio.com"
          className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
        />
        <span className="mt-1 block text-xs text-ink-soft">
          Si se deja vacío, se usa el correo configurado en el entorno del servidor.
        </span>
      </label>

      <div className="pt-1">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
        >
          {saving ? "Guardando…" : "Guardar política"}
        </button>
      </div>
    </form>
  );
}
