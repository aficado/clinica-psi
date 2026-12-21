"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cancelMyAppointmentAction, rescheduleMyAppointmentAction } from "@/lib/actions";
import type { AppointmentView } from "@/lib/schedule";
import { formatDateLongEs } from "@/lib/tz";
import { cleanDigits, cn, modalityLabel, timeLabel, waLink } from "@/lib/utils";
import { Button, Card, Chip, Icon } from "@/components/ui";
import { CalendarView } from "@/components/CalendarView";

export function MiCitaClient({
  appointment,
  brandName,
  professionalName,
  timeZone,
  whatsappNumber,
  address,
  initialYear,
  initialMonth,
}: {
  appointment: AppointmentView;
  brandName: string;
  professionalName: string;
  timeZone: string;
  whatsappNumber: string;
  address: string;
  initialYear: number;
  initialMonth: number;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"view" | "reschedule" | "cancel">("view");
  const [newDate, setNewDate] = useState<string | null>(null);
  const [newHour, setNewHour] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const hasWa = cleanDigits(whatsappNumber).length > 0;
  const formattedDate = formatDateLongEs(appointment.dateIso, timeZone);
  const formattedHour = timeLabel(appointment.hour);

  const statusMeta = {
    confirmada: { label: "Confirmada", cls: "bg-mist text-sage-dark" },
    completada: { label: "Completada", cls: "bg-mist/70 text-ink" },
    cancelada: { label: "Cancelada", cls: "bg-terracotta/15 text-ink" },
  }[appointment.status];

  const waSupportUrl = hasWa
    ? waLink(
        whatsappNumber,
        `Hola, te escribo sobre mi cita (${appointment.token}) de ${appointment.serviceName} del ${formattedDate} a las ${formattedHour} h.`,
      )
    : "/contacto";

  async function handleConfirmCancel() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await cancelMyAppointmentAction(appointment.token);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setMode("view");
      setFeedback({ kind: "ok", text: "Tu cita fue cancelada correctamente." });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo cancelar la cita. Intenta de nuevo." });
    } finally {
      setBusy(false);
    }
  }

  const isSameSlot = newDate === appointment.dateIso && newHour === appointment.hour;

  async function handleConfirmReschedule() {
    if (!newDate || newHour === null) {
      setFeedback({ kind: "error", text: "Elige una nueva fecha y un horario disponible." });
      return;
    }
    if (isSameSlot) {
      setFeedback({ kind: "error", text: "Ese ya es tu horario actual. Elige una fecha u hora diferente." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await rescheduleMyAppointmentAction(appointment.token, newDate, newHour);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        setRefreshKey((k) => k + 1);
        setNewHour(null);
        return;
      }
      setMode("view");
      setNewDate(null);
      setNewHour(null);
      setFeedback({ kind: "ok", text: "Tu cita fue reprogramada correctamente." });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo reprogramar la cita. Intenta de nuevo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={cn(
            "rounded-(--radius-card) border px-4 py-3 text-sm",
            feedback.kind === "ok"
              ? "border-sage/30 bg-mist/70 text-ink"
              : "border-terracotta/40 bg-terracotta/10 text-ink",
          )}
        >
          {feedback.text}
        </div>
      ) : null}

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Chip className={statusMeta.cls}>{statusMeta.label}</Chip>
            <h1 className="mt-3 text-3xl font-medium text-ink">{appointment.serviceName}</h1>
            <p className="mt-1 text-sm text-ink-soft">
              {brandName} · {professionalName}
            </p>
          </div>
          <p className="rounded-(--radius-input) bg-sand px-3 py-1.5 text-xs font-medium tabular-nums text-ink-soft">
            {appointment.token}
          </p>
        </div>

        <dl className="mt-6 grid gap-5 border-t border-ink/10 pt-6 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-ink-soft">Fecha</dt>
            <dd className="mt-1 font-medium capitalize text-ink">{formattedDate}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Hora ({timeZone})</dt>
            <dd className="mt-1 font-medium tabular-nums text-ink">{formattedHour} h</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Duración</dt>
            <dd className="mt-1 font-medium tabular-nums text-ink">{appointment.durationMin} min</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Modalidad</dt>
            <dd className="mt-1 font-medium text-ink">{modalityLabel(appointment.modality)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Paciente</dt>
            <dd className="mt-1 font-medium text-ink">{appointment.patientName}</dd>
          </div>
          {appointment.modality === "presencial" && address ? (
            <div>
              <dt className="text-ink-soft">Ubicación</dt>
              <dd className="mt-1 font-medium text-ink">{address}</dd>
            </div>
          ) : null}
        </dl>

        {appointment.note ? (
          <div className="mt-6 border-t border-ink/10 pt-5 text-sm">
            <p className="text-ink-soft">Nota registrada</p>
            <p className="mt-1 text-ink">{appointment.note}</p>
          </div>
        ) : null}

        {appointment.status === "confirmada" && appointment.canPatientManage ? (
          <div className="mt-6 flex flex-wrap gap-3 border-t border-ink/10 pt-6">
            <Button
              type="button"
              variant={mode === "reschedule" ? "primary" : "ghost"}
              onClick={() => {
                setFeedback(null);
                setMode(mode === "reschedule" ? "view" : "reschedule");
              }}
            >
              <Icon name="calendar" className="h-4 w-4" />
              Reprogramar cita
            </Button>
            <Button
              type="button"
              variant={mode === "cancel" ? "secondary" : "ghost"}
              onClick={() => {
                setFeedback(null);
                setMode(mode === "cancel" ? "view" : "cancel");
              }}
            >
              Cancelar cita
            </Button>
            {hasWa ? (
              <Button href={waSupportUrl} external variant="ghost">
                <Icon name="whatsapp" className="h-4 w-4" />
                Escribir por WhatsApp
              </Button>
            ) : null}
          </div>
        ) : appointment.status === "confirmada" ? (
          <div className="mt-6 rounded-(--radius-card) border border-ink/10 bg-sand/70 p-4 text-sm text-ink-soft">
            <p className="font-medium text-ink">
              {appointment.isPast
                ? "Esta cita ya pasó"
                : `Cambios en línea cerrados (${appointment.cutoffHours} h de anticipación)`}
            </p>
            <p className="mt-1">
              {appointment.isPast
                ? "Si deseas agendar una nueva sesión, puedes hacerlo desde la agenda en línea."
                : `Los cambios o cancelaciones en línea están disponibles con al menos ${appointment.cutoffHours} horas de anticipación. Si necesitas ayuda con esta cita, escríbenos directamente.`}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {hasWa ? (
                <Button href={waSupportUrl} external variant="primary">
                  <Icon name="whatsapp" className="h-4 w-4" />
                  Contactar por WhatsApp
                </Button>
              ) : (
                <Button href="/contacto" variant="primary">
                  Ir a contacto
                </Button>
              )}
              <Button href="/agendar" variant="ghost">
                Agendar nueva cita
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap gap-3 border-t border-ink/10 pt-6">
            <Button href="/agendar" variant="primary">
              Agendar otra cita
            </Button>
            {hasWa ? (
              <Button href={waSupportUrl} external variant="ghost">
                <Icon name="whatsapp" className="h-4 w-4" />
                Escribir por WhatsApp
              </Button>
            ) : null}
          </div>
        )}
      </Card>

      {mode === "reschedule" && appointment.canPatientManage ? (
        <Card className="p-6 sm:p-8">
          <h2 className="text-2xl font-medium text-ink">Elige nueva fecha y hora</h2>
          <p className="mt-1.5 text-sm text-ink-soft">
            Tu horario actual permanecerá reservado hasta que confirmes el cambio.
          </p>

          <div className="mt-6">
            <CalendarView
              serviceId={appointment.serviceId}
              timeZone={timeZone}
              initialYear={initialYear}
              initialMonth={initialMonth}
              selectedDate={newDate}
              selectedHour={newHour}
              onSelectDate={setNewDate}
              onSelectHour={setNewHour}
              excludeToken={appointment.token}
              refreshKey={refreshKey}
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setMode("view")}>
              Cancelar cambio
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={busy || !newDate || newHour === null || isSameSlot}
              onClick={handleConfirmReschedule}
            >
              {busy ? "Guardando…" : "Confirmar nuevo horario"}
            </Button>
          </div>
        </Card>
      ) : null}

      {mode === "cancel" && appointment.canPatientManage ? (
        <Card className="border-terracotta/40 p-6 sm:p-8">
          <h2 className="text-2xl font-medium text-ink">Confirmar cancelación</h2>
          <p className="mt-2 max-w-xl text-sm text-ink-soft">
            Tu cita del <span className="capitalize">{formattedDate}</span> a las{" "}
            <span className="tabular-nums">{formattedHour} h</span> se liberará inmediatamente para que otras personas puedan agendar.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="button" variant="ghost" onClick={() => setMode("view")}>
              Mantener mi cita
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={handleConfirmCancel}>
              {busy ? "Cancelando…" : "Sí, cancelar cita"}
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
