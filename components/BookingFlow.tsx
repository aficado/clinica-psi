"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { bookAppointmentAction } from "@/lib/actions";
import type { Modality, ServiceItem } from "@/lib/services";
import { formatDateLongEs } from "@/lib/tz";
import { cn, cleanDigits, formatPriceMxn, modalityLabel, timeLabel, waLink } from "@/lib/utils";
import { Button, Card, Icon } from "@/components/ui";
import { CalendarView } from "@/components/CalendarView";

interface BookingProfileProps {
  brandName: string;
  professionalName: string;
  timeZone: string;
  whatsappNumber: string;
  cancelCutoffHours: number;
  bookingWindowDays: number;
}

export function BookingFlow({
  services,
  profile,
  initialServiceSlug,
  initialYear,
  initialMonth,
}: {
  services: ServiceItem[];
  profile: BookingProfileProps;
  initialServiceSlug?: string;
  initialYear: number;
  initialMonth: number;
}) {
  const defaultService = useMemo(() => {
    if (initialServiceSlug) {
      const found = services.find((s) => s.slug === initialServiceSlug);
      if (found) return found;
    }
    return services[0] ?? null;
  }, [services, initialServiceSlug]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [serviceId, setServiceId] = useState<number>(defaultService?.id ?? 0);
  const [modality, setModality] = useState<Modality>(defaultService?.modalities[0] ?? "presencial");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [patientName, setPatientName] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmedToken, setConfirmedToken] = useState<string | null>(null);

  const activeService = useMemo(
    () => services.find((s) => s.id === serviceId) ?? null,
    [services, serviceId],
  );

  function chooseService(svc: ServiceItem) {
    if (svc.id !== serviceId) {
      setServiceId(svc.id);
      setModality(svc.modalities.includes(modality) ? modality : svc.modalities[0]);
      setSelectedDate(null);
      setSelectedHour(null);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!activeService || !selectedDate || selectedHour === null) {
      setError("Selecciona un servicio, una fecha y una hora.");
      return;
    }
    if (patientName.trim().length < 3) {
      setError("Escribe tu nombre completo (mínimo 3 caracteres).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail.trim())) {
      setError("Escribe un correo electrónico válido.");
      return;
    }
    if (patientPhone.trim() && cleanDigits(patientPhone).length < 10) {
      setError("El teléfono debe tener al menos 10 dígitos, o déjalo en blanco.");
      return;
    }
    if (!consent) {
      setError("Acepta el aviso de privacidad para confirmar tu cita.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await bookAppointmentAction({
        serviceId: activeService.id,
        modality,
        dateIso: selectedDate,
        hour: selectedHour,
        patientName: patientName.trim(),
        patientEmail: patientEmail.trim(),
        patientPhone: patientPhone.trim(),
        note: note.trim(),
        consent: true,
      });

      if (!res.ok) {
        setError(res.error);
        if (
          res.error.toLowerCase().includes("horario") ||
          res.error.toLowerCase().includes("ocup") ||
          res.error.toLowerCase().includes("traslapa")
        ) {
          setRefreshKey((k) => k + 1);
          setSelectedHour(null);
          setStep(2);
        }
        return;
      }

      setConfirmedToken(res.token);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("No se pudo registrar tu cita. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  if (services.length === 0 || !activeService) {
    return (
      <Card className="p-6 sm:p-8">
        <h2 className="text-2xl font-medium text-ink">No hay servicios disponibles por el momento</h2>
        <p className="mt-2 text-sm text-ink-soft">
          Escríbenos directamente para confirmar disponibilidad y horarios.
        </p>
        <div className="mt-5">
          <Button
            href={
              cleanDigits(profile.whatsappNumber)
                ? waLink(profile.whatsappNumber, `Hola, me gustaría agendar una cita en ${profile.brandName}.`)
                : "/contacto"
            }
            external={cleanDigits(profile.whatsappNumber).length > 0}
            variant="primary"
          >
            Ir a contacto
          </Button>
        </div>
      </Card>
    );
  }

  if (confirmedToken && selectedDate && selectedHour !== null) {
    const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
    const fechaLabel = formatDateLongEs(selectedDate, profile.timeZone);
    const horaLabel = timeLabel(selectedHour);
    const waMessage = [
      `Hola, acabo de agendar una cita en ${profile.brandName}.`,
      `Servicio: ${activeService.name} (${modalityLabel(modality)})`,
      `Fecha: ${fechaLabel} a las ${horaLabel} h`,
      `Código: ${confirmedToken}`,
    ].join("\n");

    return (
      <Card className="p-6 sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-mist text-sage-dark">
          <Icon name="check" className="h-6 w-6" />
        </div>
        <h2 className="mt-5 text-3xl font-medium text-ink">Tu cita está confirmada</h2>
        <p className="mt-2 max-w-xl text-base text-ink-soft">
          Guarda tu enlace de gestión para consultar los detalles, reprogramar o cancelar con al menos{" "}
          {profile.cancelCutoffHours} horas de anticipación.
        </p>

        <dl className="mt-6 grid gap-4 rounded-(--radius-card) border border-ink/10 bg-sand/60 p-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-soft">Servicio</dt>
            <dd className="mt-0.5 font-medium text-ink">{activeService.name}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Modalidad</dt>
            <dd className="mt-0.5 font-medium text-ink">{modalityLabel(modality)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Fecha</dt>
            <dd className="mt-0.5 font-medium capitalize text-ink">{fechaLabel}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Hora</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-ink">{horaLabel} h</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Profesional</dt>
            <dd className="mt-0.5 font-medium text-ink">{profile.professionalName}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Código de reserva</dt>
            <dd className="mt-0.5 break-all font-medium tabular-nums text-ink">{confirmedToken}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button href={`/mi-cita/${confirmedToken}`} variant="primary">
            Ver o gestionar mi cita
          </Button>
          {hasWa ? (
            <Button href={waLink(profile.whatsappNumber, waMessage)} external variant="ghost">
              <Icon name="whatsapp" className="h-4 w-4" />
              Enviar comprobante por WhatsApp
            </Button>
          ) : null}
        </div>
      </Card>
    );
  }

  const steps = [
    { num: 1 as const, label: "Servicio y modalidad" },
    { num: 2 as const, label: "Fecha y hora" },
    { num: 3 as const, label: "Tus datos" },
  ];

  const priceLabel = formatPriceMxn(activeService.priceMxn);

  return (
    <div className="space-y-6">
      <ol className="grid gap-2 sm:grid-cols-3" aria-label="Pasos para agendar">
        {steps.map((s) => {
          const isCurrent = step === s.num;
          const isDone = step > s.num;
          const canJump = s.num === 1 || (s.num === 2 && Boolean(activeService)) || (s.num === 3 && selectedDate !== null && selectedHour !== null);

          return (
            <li key={s.num}>
              <button
                type="button"
                disabled={!canJump}
                onClick={() => {
                  setError("");
                  setStep(s.num);
                }}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 rounded-(--radius-card) border px-4 py-2.5 text-left text-sm transition-colors",
                  isCurrent
                    ? "border-sage bg-mist/75 font-medium text-ink"
                    : isDone
                      ? "border-ink/15 bg-white text-ink hover:border-sage"
                      : "border-ink/10 bg-white/70 text-ink-soft disabled:cursor-not-allowed",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                    isCurrent
                      ? "bg-sage text-white"
                      : isDone
                        ? "bg-mist text-sage-dark"
                        : "bg-sand text-ink-soft",
                  )}
                >
                  {isDone ? <Icon name="check" className="h-3.5 w-3.5" /> : s.num}
                </span>
                <span className="truncate">{s.label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {step === 1 ? (
        <Card className="p-5 sm:p-8">
          <h2 className="text-2xl font-medium text-ink">1. Elige el servicio y la modalidad</h2>
          <p className="mt-1.5 text-sm text-ink-soft">
            Sesión con {profile.professionalName}.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {services.map((svc) => {
              const selected = svc.id === serviceId;
              const price = formatPriceMxn(svc.priceMxn);
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => chooseService(svc)}
                  aria-pressed={selected}
                  className={cn(
                    "flex h-full flex-col rounded-(--radius-card) border p-4 text-left transition-colors",
                    selected
                      ? "border-sage bg-mist/60"
                      : "border-ink/10 bg-white hover:border-sage/60 hover:bg-mist/25",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-display text-lg font-medium text-ink">{svc.name}</span>
                    {selected ? (
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sage text-white">
                        <Icon name="check" className="h-3 w-3" />
                      </span>
                    ) : null}
                  </div>
                  {svc.summary ? (
                    <p className="mt-1.5 line-clamp-2 text-sm text-ink-soft">{svc.summary}</p>
                  ) : null}
                  <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 text-xs text-ink-soft tabular-nums">
                    <span>{svc.durationMin} min</span>
                    {price ? <span>{price}</span> : null}
                    <span>{svc.modalities.map(modalityLabel).join(" / ")}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <fieldset className="mt-6 border-t border-ink/10 pt-6">
            <legend className="text-sm font-medium text-ink">Modalidad de la sesión</legend>
            <div className="mt-3 flex flex-wrap gap-3">
              {activeService.modalities.map((mod) => {
                const active = modality === mod;
                return (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => setModality(mod)}
                    aria-pressed={active}
                    className={cn(
                      "min-h-11 rounded-(--radius-btn) border px-4 py-2 text-sm font-medium transition-colors",
                      active
                        ? "border-sage bg-sage text-white"
                        : "border-ink/15 bg-white text-ink hover:border-sage",
                    )}
                  >
                    {modalityLabel(mod)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-8 flex justify-end">
            <Button type="button" variant="primary" onClick={() => setStep(2)}>
              Elegir fecha y hora
              <Icon name="arrow" className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 2 ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-2xl font-medium text-ink">2. Selecciona fecha y hora</h2>
              <p className="mt-1 text-sm text-ink-soft">
                {activeService.name} ({activeService.durationMin} min, {modalityLabel(modality)}). Agenda abierta hasta {profile.bookingWindowDays} días.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-sm font-medium text-sage underline underline-offset-4 hover:text-sage-dark"
            >
              Cambiar servicio
            </button>
          </div>

          {error ? (
            <p role="alert" className="rounded-(--radius-input) border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-sm text-ink">
              {error}
            </p>
          ) : null}

          <CalendarView
            serviceId={activeService.id}
            timeZone={profile.timeZone}
            initialYear={initialYear}
            initialMonth={initialMonth}
            selectedDate={selectedDate}
            selectedHour={selectedHour}
            onSelectDate={setSelectedDate}
            onSelectHour={setSelectedHour}
            refreshKey={refreshKey}
          />

          <div className="flex items-center justify-between gap-3">
            <Button type="button" variant="ghost" onClick={() => setStep(1)}>
              <Icon name="chevronLeft" className="h-4 w-4" />
              Atrás
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!selectedDate || selectedHour === null}
              onClick={() => setStep(3)}
            >
              Continuar con tus datos
              <Icon name="arrow" className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {step === 3 && selectedDate && selectedHour !== null ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)]">
          <Card className="p-5 sm:p-8">
            <h2 className="text-2xl font-medium text-ink">3. Completa tus datos</h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              Usaremos tu correo para enviarte el enlace de gestión y recordatorio de tu sesión.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="patient-name" className="mb-1.5 block text-sm font-medium text-ink">
                  Nombre completo
                </label>
                <input
                  id="patient-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="min-h-11 w-full rounded-(--radius-input) border border-ink/20 bg-white px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="patient-email" className="mb-1.5 block text-sm font-medium text-ink">
                    Correo electrónico
                  </label>
                  <input
                    id="patient-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={patientEmail}
                    onChange={(e) => setPatientEmail(e.target.value)}
                    className="min-h-11 w-full rounded-(--radius-input) border border-ink/20 bg-white px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="patient-phone" className="mb-1.5 block text-sm font-medium text-ink">
                    Teléfono / WhatsApp (opcional)
                  </label>
                  <input
                    id="patient-phone"
                    type="tel"
                    autoComplete="tel"
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="10 dígitos"
                    className="min-h-11 w-full rounded-(--radius-input) border border-ink/20 bg-white px-3.5 text-sm text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="patient-note" className="mb-1.5 block text-sm font-medium text-ink">
                  Motivo breve o nota (opcional)
                </label>
                <textarea
                  id="patient-note"
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Por ejemplo: primera consulta, preferencia de contacto, etc."
                  className="w-full rounded-(--radius-input) border border-ink/20 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-(--radius-input) border border-ink/10 bg-sand/55 p-3.5 text-sm text-ink-soft">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 rounded border-ink/30 accent-sage"
                />
                <span>
                  Acepto el{" "}
                  <Link href="/privacidad" target="_blank" className="font-medium text-sage hover:text-sage-dark">
                    aviso de privacidad
                  </Link>{" "}
                  y autorizo el uso de mis datos únicamente para gestionar mi cita.
                </span>
              </label>

              {error ? (
                <p role="alert" className="rounded-(--radius-input) border border-terracotta/40 bg-terracotta/10 px-3.5 py-2.5 text-sm text-ink">
                  {error}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={() => setStep(2)}>
                  <Icon name="chevronLeft" className="h-4 w-4" />
                  Cambiar fecha
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting ? "Confirmando…" : "Confirmar cita"}
                </Button>
              </div>
            </form>
          </Card>

          <Card className="h-fit p-5 sm:p-6">
            <h3 className="font-display text-lg font-medium text-ink">Resumen de tu cita</h3>
            <dl className="mt-4 space-y-3 border-t border-ink/10 pt-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Servicio</dt>
                <dd className="text-right font-medium text-ink">{activeService.name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Modalidad</dt>
                <dd className="text-right font-medium text-ink">{modalityLabel(modality)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Duración</dt>
                <dd className="text-right font-medium tabular-nums text-ink">{activeService.durationMin} min</dd>
              </div>
              {priceLabel ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-soft">Inversión</dt>
                  <dd className="text-right font-medium tabular-nums text-ink">{priceLabel}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-t border-ink/10 pt-3">
                <dt className="text-ink-soft">Fecha</dt>
                <dd className="text-right font-medium capitalize text-ink">
                  {formatDateLongEs(selectedDate, profile.timeZone)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Hora</dt>
                <dd className="text-right font-medium tabular-nums text-ink">
                  {timeLabel(selectedHour)} h
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Profesional</dt>
                <dd className="text-right font-medium text-ink">{profile.professionalName}</dd>
              </div>
            </dl>
            <p className="mt-4 border-t border-ink/10 pt-4 text-xs text-ink-soft">
              Puedes reprogramar o cancelar sin costo con al menos {profile.cancelCutoffHours} horas de anticipación.
            </p>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
