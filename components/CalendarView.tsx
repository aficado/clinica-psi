"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchDayAvailabilityAction, fetchMonthAvailabilityAction } from "@/lib/actions";
import type { DaySlots } from "@/lib/schedule";
import { formatDateLongEs } from "@/lib/tz";
import { cn, timeLabel } from "@/lib/utils";
import { Icon } from "@/components/ui";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS_ES = [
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

function mondayIndex(year: number, month: number): number {
  const jsDow = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0)).getUTCDay();
  return (jsDow + 6) % 7;
}

function dayNumber(dateIso: string): number {
  return Number(dateIso.split("-")[2]);
}

function formatMonthLabel(year: number, month: number): string {
  return `${MONTHS_ES[month - 1] ?? ""} ${year}`;
}

export function CalendarView({
  serviceId,
  timeZone,
  initialYear,
  initialMonth,
  selectedDate,
  selectedHour,
  onSelectDate,
  onSelectHour,
  excludeToken,
  refreshKey = 0,
}: {
  serviceId: number;
  timeZone: string;
  initialYear: number;
  initialMonth: number;
  selectedDate: string | null;
  selectedHour: number | null;
  onSelectDate: (dateIso: string | null) => void;
  onSelectHour: (hour: number | null) => void;
  excludeToken?: string;
  refreshKey?: number;
}) {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [days, setDays] = useState<DaySlots[]>([]);
  const [loadingMonth, setLoadingMonth] = useState(true);
  const [monthError, setMonthError] = useState("");

  const [dayDetail, setDayDetail] = useState<DaySlots | null>(null);
  const [loadingDay, setLoadingDay] = useState(false);
  const [dayError, setDayError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoadingMonth(true);
    setMonthError("");

    fetchMonthAvailabilityAction(year, month, serviceId, excludeToken)
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setDays(res.days);
        } else {
          setMonthError(res.error);
          setDays([]);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMonthError("No se pudo cargar la disponibilidad del mes.");
          setDays([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMonth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [year, month, serviceId, excludeToken, refreshKey]);

  useEffect(() => {
    if (!selectedDate) {
      setDayDetail(null);
      setDayError("");
      return;
    }

    let cancelled = false;
    setLoadingDay(true);
    setDayError("");

    fetchDayAvailabilityAction(selectedDate, serviceId, excludeToken)
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setDayDetail(res.day);
          if (selectedHour !== null) {
            const slot = res.day.hours.find((h) => h.hour === selectedHour);
            if (!slot || slot.taken || slot.current) onSelectHour(null);
          }
        } else {
          setDayError(res.error);
          setDayDetail(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDayError("No se pudieron cargar los horarios de ese día.");
          setDayDetail(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDay(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, serviceId, excludeToken, refreshKey]);

  const leadingBlanks = useMemo(() => mondayIndex(year, month), [year, month]);

  const minYm = initialYear * 12 + initialMonth;
  const currentYm = year * 12 + month;
  const maxYm = minYm + 12;

  function prevMonth() {
    if (currentYm <= minYm) return;
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (currentYm >= maxYm) return;
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="rounded-(--radius-card) border border-ink/10 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 pb-4">
          <button
            type="button"
            onClick={prevMonth}
            disabled={currentYm <= minYm}
            aria-label="Mes anterior"
            className="inline-flex h-10 w-10 items-center justify-center rounded-(--radius-btn) border border-ink/15 text-ink transition-colors hover:border-sage hover:text-sage disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="chevronLeft" className="h-4 w-4" />
          </button>

          <h3 className="font-display text-lg font-medium text-ink">
            {formatMonthLabel(year, month)}
          </h3>

          <button
            type="button"
            onClick={nextMonth}
            disabled={currentYm >= maxYm}
            aria-label="Mes siguiente"
            className="inline-flex h-10 w-10 items-center justify-center rounded-(--radius-btn) border border-ink/15 text-ink transition-colors hover:border-sage hover:text-sage disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="chevronRight" className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 pb-2 text-center text-xs font-medium text-ink-soft">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="py-1">
              {wd}
            </div>
          ))}
        </div>

        {monthError ? (
          <div className="rounded-(--radius-input) border border-terracotta/40 bg-terracotta/10 p-4 text-sm text-ink">
            {monthError}
          </div>
        ) : loadingMonth ? (
          <div className="grid grid-cols-7 gap-1.5 py-2" aria-busy="true" aria-label="Cargando calendario">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="h-11 rounded-lg bg-mist/50" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} aria-hidden="true" />
            ))}
            {days.map((d) => {
              const available = d.reason === null && d.freeCount > 0;
              const isSelected = selectedDate === d.dateIso;
              const ariaReason = available
                ? `${d.freeCount} horarios disponibles`
                : d.reason === "sin_cupo"
                  ? "Sin cupo"
                  : d.reason === "cerrado"
                    ? d.blockedLabel || "Cerrado"
                    : d.reason === "no_atiende"
                      ? "No hay atención"
                      : "Fuera de rango";

              return (
                <button
                  key={d.dateIso}
                  type="button"
                  disabled={!available}
                  onClick={() => {
                    onSelectDate(d.dateIso);
                    onSelectHour(null);
                  }}
                  aria-pressed={isSelected}
                  aria-label={`${formatDateLongEs(d.dateIso, timeZone)}, ${ariaReason}`}
                  className={cn(
                    "flex h-11 flex-col items-center justify-center rounded-lg border text-sm tabular-nums transition-colors",
                    isSelected
                      ? "border-sage bg-sage font-medium text-white"
                      : available
                        ? "border-ink/10 bg-mist/45 text-ink hover:border-sage hover:bg-mist"
                        : "cursor-not-allowed border-transparent bg-transparent text-ink-soft/45",
                  )}
                >
                  <span>{dayNumber(d.dateIso)}</span>
                  {available && !isSelected ? (
                    <span className="mt-0.5 h-1 w-1 rounded-full bg-sage" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink/10 pt-3 text-xs text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-mist border border-ink/15" aria-hidden="true" />
            Con disponibilidad
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sage" aria-hidden="true" />
            Seleccionado
          </span>
          <span className="ml-auto text-xs text-ink-soft">Hora local ({timeZone})</span>
        </div>
      </div>

      <div className="flex flex-col rounded-(--radius-card) border border-ink/10 bg-white p-4 sm:p-5">
        <h3 className="font-display text-lg font-medium text-ink">Horarios disponibles</h3>

        {!selectedDate ? (
          <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-(--radius-input) border border-dashed border-ink/15 bg-sand/50 px-4 py-8 text-center">
            <Icon name="calendar" className="mb-2 h-5 w-5 text-sage" />
            <p className="text-sm text-ink-soft">
              Elige una fecha disponible en el calendario para ver las horas libres.
            </p>
          </div>
        ) : (
          <div className="mt-3 flex flex-1 flex-col">
            <p className="text-sm font-medium capitalize text-ink-soft">
              {formatDateLongEs(selectedDate, timeZone)}
            </p>

            {dayError ? (
              <p role="alert" className="mt-4 rounded-(--radius-input) border border-terracotta/40 bg-terracotta/10 p-3 text-sm text-ink">
                {dayError}
              </p>
            ) : loadingDay ? (
              <div className="mt-4 grid grid-cols-3 gap-2" aria-busy="true">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-11 rounded-(--radius-btn) bg-mist/50" />
                ))}
              </div>
            ) : dayDetail && dayDetail.hours.length > 0 ? (
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3">
                {dayDetail.hours.map((slot) => {
                  const isCurrent = Boolean(slot.current);
                  const isDisabled = slot.taken || isCurrent;
                  const chosen = !isDisabled && selectedHour === slot.hour;
                  return (
                    <button
                      key={slot.hour}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (!isDisabled) onSelectHour(slot.hour);
                      }}
                      aria-pressed={chosen}
                      aria-label={
                        isCurrent
                          ? `${timeLabel(slot.hour)} h, tu horario actual`
                          : slot.taken
                            ? `${timeLabel(slot.hour)} h, ocupado`
                            : `${timeLabel(slot.hour)} h, disponible`
                      }
                      className={cn(
                        "flex min-h-11 flex-col items-center justify-center rounded-(--radius-btn) border px-2 py-1 text-sm font-medium tabular-nums transition-colors",
                        chosen
                          ? "border-sage bg-sage text-white"
                          : isCurrent
                            ? "cursor-not-allowed border-sage/45 bg-mist/60 text-sage-dark"
                            : slot.taken
                              ? "cursor-not-allowed border-ink/10 bg-sand/60 text-ink-soft/45 line-through"
                              : "border-ink/15 bg-white text-ink hover:border-sage hover:bg-mist/50",
                      )}
                    >
                      <span>{timeLabel(slot.hour)}</span>
                      {isCurrent ? (
                        <span className="text-[10px] font-normal leading-none">Actual</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 rounded-(--radius-input) border border-ink/10 bg-sand/60 p-4 text-sm text-ink-soft">
                {dayDetail?.reason === "cerrado"
                  ? `Este día no está disponible (${dayDetail.blockedLabel || "Bloqueo"}).`
                  : dayDetail?.reason === "sin_cupo"
                    ? "Ya no quedan horarios libres en este día. Prueba otra fecha."
                    : "No hay horarios disponibles para esta fecha."}
              </div>
            )}

            {selectedHour !== null ? (
              <p className="mt-auto pt-5 text-sm text-ink">
                Horario elegido:{" "}
                <strong className="font-medium tabular-nums text-sage-dark">
                  {timeLabel(selectedHour)} h
                </strong>
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
