"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { requestCourseEnrollmentAction } from "@/lib/actions-lms";
import { Button, Icon } from "@/components/ui";
import { cleanDigits, formatPriceMxn, waLink } from "@/lib/utils";

export function CourseEnrollBox({
  courseId,
  courseSlug,
  courseTitle,
  priceMxn,
  moduleCount,
  lessonCount,
  totalDurationLabel,
  userRole,
  enrollmentStatus,
  whatsappNumber,
  brandName,
}: {
  courseId: number;
  courseSlug: string;
  courseTitle: string;
  priceMxn: number | null;
  moduleCount: number;
  lessonCount: number;
  totalDurationLabel: string | null;
  userRole: "admin" | "student" | null;
  enrollmentStatus: "activa" | "pendiente" | null;
  whatsappNumber: string;
  brandName: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"activa" | "pendiente" | null>(enrollmentStatus);
  const [paymentNote, setPaymentNote] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const priceLabel = formatPriceMxn(priceMxn);
  const hasWa = cleanDigits(whatsappNumber).length > 0;
  const confirmWaHref = hasWa
    ? waLink(
        whatsappNumber,
        `Hola, solicité inscripción al curso "${courseTitle}" en ${brandName} y quiero confirmar mi pago para activar el acceso.`,
      )
    : "/contacto";

  function handleRequestEnrollment(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        const res = await requestCourseEnrollmentAction(courseId, paymentNote.trim() || undefined);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setStatus(res.status);
        router.refresh();
      } catch {
        setError("No se pudo enviar la solicitud. Intenta nuevamente.");
      }
    });
  }

  return (
    <aside
      aria-label="Inscripción al curso"
      className="rounded-(--radius-card) border border-ink/10 bg-white p-6 shadow-[0_1px_2px_rgba(31,42,39,0.05)]"
    >
      <div className="border-b border-ink/10 pb-5">
        <p className="text-xs text-ink-soft">Inversión</p>
        <p className="mt-1 font-display text-3xl font-medium text-ink tabular-nums">
          {priceLabel ?? "Acceso con solicitud"}
        </p>
        {priceLabel ? (
          <p className="mt-1 text-xs text-ink-soft">Pago único · Activación manual tras confirmar</p>
        ) : (
          <p className="mt-1 text-xs text-ink-soft">Activación manual por el equipo de {brandName}</p>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-3 border-b border-ink/10 py-4 text-center">
        <div>
          <dt className="text-xs text-ink-soft">Módulos</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink tabular-nums">{moduleCount}</dd>
        </div>
        <div className="border-x border-ink/10">
          <dt className="text-xs text-ink-soft">Lecciones</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink tabular-nums">{lessonCount}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-soft">Duración</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink tabular-nums">
            {totalDurationLabel ?? "—"}
          </dd>
        </div>
      </dl>

      <div className="mt-5 space-y-3">
        {userRole === "admin" ? (
          <>
            <p className="text-xs leading-relaxed text-ink-soft">
              Estás conectado como administrador. Puedes abrir todas las lecciones en modo vista previa.
            </p>
            <Button href={`/aula/${courseSlug}`} variant="primary" className="w-full">
              Abrir vista previa en Aula
            </Button>
            <Link
              href="/admin/lms"
              className="no-underline flex min-h-10 w-full items-center justify-center rounded-(--radius-btn) border border-ink/15 px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage"
            >
              Gestionar en Admin LMS
            </Link>
          </>
        ) : status === "activa" ? (
          <>
            <div className="flex items-start gap-2.5 rounded-(--radius-btn) border border-sage/25 bg-mist/60 p-3 text-sm text-ink">
              <Icon name="check" className="mt-0.5 h-4 w-4 text-sage" />
              <p className="text-xs leading-relaxed text-ink">
                Tu inscripción está activa. Puedes entrar al aula cuando quieras.
              </p>
            </div>
            <Button href={`/aula/${courseSlug}`} variant="primary" className="w-full">
              Entrar a mis clases
            </Button>
          </>
        ) : status === "pendiente" ? (
          <>
            <div className="rounded-(--radius-btn) border border-ink/15 bg-sand/70 p-4">
              <p className="text-sm font-medium text-ink">
                Solicitud enviada · pendiente de activación
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                Recibimos tu solicitud. Cuando confirmes tu pago por WhatsApp o contacto, activaremos tu acceso en el aula.
              </p>
            </div>
            <Button
              href={confirmWaHref}
              external={hasWa}
              variant="primary"
              className="w-full"
            >
              {hasWa ? (
                <>
                  <Icon name="whatsapp" className="h-4 w-4" />
                  <span>Confirmar pago por WhatsApp</span>
                </>
              ) : (
                <span>Ir a contacto</span>
              )}
            </Button>
            <Link
              href="/aula"
              className="no-underline flex min-h-10 w-full items-center justify-center rounded-(--radius-btn) border border-ink/15 px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage"
            >
              Ver estado en mi aula
            </Link>
          </>
        ) : userRole === "student" ? (
          <form onSubmit={handleRequestEnrollment} className="space-y-3">
            <div>
              <label
                htmlFor="payment-note"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                Referencia o nota (opcional)
              </label>
              <input
                id="payment-note"
                type="text"
                maxLength={240}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Folio de transferencia o comentario"
                className="min-h-11 w-full rounded-(--radius-input) border border-ink/15 bg-sand/40 px-3 text-sm text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
              />
            </div>

            {error ? (
              <p role="alert" className="text-xs leading-relaxed text-terracotta-dark">
                {error}
              </p>
            ) : null}

            <Button type="submit" variant="primary" disabled={isPending} className="w-full">
              {isPending ? "Enviando solicitud..." : "Solicitar inscripción"}
            </Button>
            <p className="text-xs leading-relaxed text-ink-soft">
              Sin cobro automático en esta pantalla. Recibirás instrucciones para confirmar tu acceso.
            </p>
          </form>
        ) : (
          <>
            <Button
              href={`/aula/registro?next=${encodeURIComponent(`/cursos/${courseSlug}`)}`}
              variant="primary"
              className="w-full"
            >
              Crear cuenta e inscribirme
            </Button>
            <Button
              href={`/aula/login?next=${encodeURIComponent(`/cursos/${courseSlug}`)}`}
              variant="ghost"
              className="w-full"
            >
              Ya tengo cuenta
            </Button>
            <p className="pt-1 text-xs leading-relaxed text-ink-soft">
              Crea tu cuenta de alumno para solicitar tu inscripción y seguir tu avance en línea.
            </p>
          </>
        )}
      </div>
    </aside>
  );
}
