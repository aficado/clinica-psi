"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { serviceCategories } from "@/lib/data";
import type { ServiceView } from "@/lib/content";
import {
  deleteService,
  reorderServices,
  restoreService,
  toggleServiceVisible,
} from "@/lib/content/actions";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui";
import { ServiceForm } from "./content/ServiceForm";

const modLabel = (m: string) => (m === "enlinea" ? "En línea" : "Presencial");
const catLabel = (key: string) => serviceCategories.find((c) => c.key === key)?.label ?? key;

/**
 * Gestor unificado de servicios (`/admin/servicios`):
 * alta, edición, foto directa, orden ↑/↓, visibilidad en 1 clic y borrado con Deshacer.
 */
export function ServicesManager({
  services,
  resourceOptions,
  isAdmin,
  initialEdit,
}: {
  services: ServiceView[];
  resourceOptions: { key: string; label: string }[];
  isAdmin: boolean;
  initialEdit?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(() => {
    if (!initialEdit) return null;
    return services.some((s) => s.slug === initialEdit) ? initialEdit : null;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<{ slug: string; name: string } | null>(null);

  async function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "No se pudo completar la acción.");
      else router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function move(slug: string, dir: -1 | 1) {
    const slugs = services.map((s) => s.slug);
    const idx = slugs.indexOf(slug);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= slugs.length) return;
    [slugs[idx], slugs[target]] = [slugs[target], slugs[idx]];
    void run(() => reorderServices(slugs));
  }

  const editingService =
    editing && editing !== "new" ? services.find((s) => s.slug === editing) ?? null : null;

  if (editing !== null) {
    return (
      <div className="rounded-(--radius-card) border border-ink/10 bg-white p-6">
        <ServiceForm
          initial={editingService}
          resourceOptions={resourceOptions}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
          onCancel={() => setEditing(null)}
        />
      </div>
    );
  }

  const btn =
    "inline-flex min-h-11 items-center rounded-(--radius-btn) border border-ink/15 bg-white px-3.5 text-sm font-semibold text-ink-soft transition-colors hover:border-sage hover:text-sage disabled:opacity-40";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          {services.filter((s) => s.visible).length} visible(s) de {services.length} · el orden de esta lista es el que ven tus pacientes.
        </p>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="btn inline-flex min-h-11 items-center gap-2 rounded-(--radius-btn) bg-terracotta px-5 py-2.5 text-sm font-semibold text-ink hover:bg-terracotta-dark"
        >
          + Nuevo servicio
        </button>
      </div>

      {error ? (
        <p role="alert" className="rounded-(--radius-btn) bg-terracotta/10 px-4 py-3 text-sm font-semibold text-terracotta-dark">
          {error}
        </p>
      ) : null}

      {deleted ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-sage/30 bg-sage/10 px-4 py-3 text-sm text-ink"
        >
          <p>
            Se eliminó <strong>{deleted.name}</strong>.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void run(async () => {
                const res = await restoreService(deleted.slug);
                if (res.ok) setDeleted(null);
                return res;
              });
            }}
            className="btn inline-flex min-h-11 items-center gap-2 rounded-(--radius-btn) bg-sage px-4 py-2 text-sm font-semibold text-white hover:bg-sage-dark"
          >
            <Icon name="arrow" className="h-4 w-4 rotate-180" />
            Deshacer
          </button>
        </div>
      ) : null}

      {services.length === 0 ? (
        <div className="rounded-(--radius-card) border border-ink/10 bg-white p-8 text-center">
          <p className="font-semibold text-ink">Todavía no hay servicios registrados</p>
          <p className="mt-1 text-sm text-ink-soft">
            Crea el primer servicio para empezar a mostrarlo en la página.
          </p>
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="btn mt-4 inline-flex min-h-11 items-center rounded-(--radius-btn) bg-sage px-5 py-2.5 text-sm font-semibold text-white hover:bg-sage-dark"
          >
            Crear primer servicio
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {services.map((s, i) => (
            <li
              key={s.slug}
              className={cn(
                "flex flex-col gap-4 rounded-(--radius-card) border border-ink/10 bg-white p-4 sm:flex-row sm:items-center",
                !s.visible && "opacity-75",
              )}
            >
              <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-ink/10 bg-mist">
                {s.image ? (
                  <img src={s.image} alt={s.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sage/60">
                    <Icon name="leaf" className="h-7 w-7" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink">{s.name}</p>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      s.visible ? "bg-sage/15 text-sage-dark" : "bg-mist text-ink-soft",
                    )}
                  >
                    {s.visible ? "Visible" : "Oculto"}
                  </span>
                  {s.price ? (
                    <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold text-ink">
                      {s.price}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-ink-soft">
                  {catLabel(s.category)} · {s.duration} min · {s.modalities.map(modLabel).join(" y ")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="flex gap-1">
                  <button
                    type="button"
                    className={btn}
                    disabled={busy || i === 0}
                    onClick={() => move(s.slug, -1)}
                    aria-label={`Subir ${s.name}`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className={btn}
                    disabled={busy || i === services.length - 1}
                    onClick={() => move(s.slug, 1)}
                    aria-label={`Bajar ${s.name}`}
                  >
                    ↓
                  </button>
                </span>
                <button
                  type="button"
                  className={btn}
                  disabled={busy}
                  onClick={() => void run(() => toggleServiceVisible(s.slug, !s.visible))}
                >
                  {s.visible ? "Ocultar" : "Mostrar"}
                </button>
                <button type="button" className={btn} onClick={() => setEditing(s.slug)}>
                  Editar
                </button>
                <a
                  href={`/servicios/${s.slug}`}
                  target="_blank"
                  rel="noopener"
                  className={cn(btn, "no-underline")}
                >
                  Ver
                </a>
                {isAdmin ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm(`¿Eliminar «${s.name}»? Podrás deshacerlo.`)) return;
                      void run(async () => {
                        const res = await deleteService(s.slug);
                        if (res.ok) setDeleted({ slug: s.slug, name: s.name });
                        return res;
                      });
                    }}
                    className="inline-flex min-h-11 items-center rounded-(--radius-btn) border border-terracotta/40 bg-white px-3.5 text-sm font-semibold text-terracotta-dark hover:bg-terracotta/10 disabled:opacity-40"
                  >
                    Eliminar
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
