"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminSetEnrollmentStatusAction } from "@/lib/actions-lms";
import type { EnrollmentRecord } from "@/lib/lms";

function formatShortDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
    }).format(new Date(ts));
  } catch {
    return "—";
  }
}

export function LmsOverviewPending({
  items,
}: {
  items: EnrollmentRecord[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleActivate(id: number) {
    setBusyId(id);
    setError(null);
    try {
      const res = await adminSetEnrollmentStatusAction(id, "activa");
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    } catch {
      setError("No se pudo activar la solicitud");
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="px-5 py-8 text-sm text-ink-soft/75">
        Sin solicitudes pendientes
      </div>
    );
  }

  return (
    <div>
      {error ? (
        <p
          role="alert"
          className="border-b border-ink/10 bg-terracotta/10 px-5 py-2.5 text-xs text-ink"
        >
          {error}
        </p>
      ) : null}

      <ul className="divide-y divide-ink/10">
        {items.map((enr) => (
          <li
            key={enr.id}
            className="flex items-center justify-between gap-4 px-5 py-3.5"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">
                {enr.studentName}
              </p>
              <p className="truncate text-xs text-ink-soft">
                {enr.courseTitle}
              </p>
              <p className="mt-0.5 text-xs tabular-nums text-ink-soft/75">
                {formatShortDate(enr.requestedAt)}
              </p>
            </div>

            <button
              type="button"
              disabled={busyId === enr.id}
              onClick={() => handleActivate(enr.id)}
              className="inline-flex h-8 shrink-0 items-center rounded-lg bg-sage px-3 text-xs font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
            >
              {busyId === enr.id ? "Activando…" : "Activar"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
