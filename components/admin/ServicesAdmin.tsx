"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminDeleteServiceAction,
  adminReorderServiceAction,
  adminRestoreServiceAction,
  adminSaveServiceAction,
  adminToggleServiceAction,
} from "@/lib/actions";
import type { Modality, ServiceFaq, ServiceItem } from "@/lib/services";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { Icon } from "@/components/ui";
import { cn, formatPriceMxn, modalityLabel } from "@/lib/utils";

interface ServiceDraft {
  id?: number;
  name: string;
  slug: string;
  category: string;
  durationMin: number;
  bufferMin: number;
  priceMxn: string;
  modalities: Modality[];
  summary: string;
  description: string;
  benefitsText: string;
  faq: ServiceFaq[];
  imageUrl: string;
  visible: boolean;
}

function emptyDraft(): ServiceDraft {
  return {
    name: "",
    slug: "",
    category: "Terapia",
    durationMin: 50,
    bufferMin: 10,
    priceMxn: "",
    modalities: ["presencial", "enlinea"],
    summary: "",
    description: "",
    benefitsText: "",
    faq: [],
    imageUrl: "",
    visible: true,
  };
}

function toDraft(s: ServiceItem): ServiceDraft {
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    category: s.category,
    durationMin: s.durationMin,
    bufferMin: s.bufferMin,
    priceMxn: s.priceMxn ? String(s.priceMxn) : "",
    modalities: [...s.modalities],
    summary: s.summary,
    description: s.description,
    benefitsText: s.benefits.join("\n"),
    faq: s.faq.map((f) => ({ ...f })),
    imageUrl: s.imageUrl,
    visible: s.visible,
  };
}

export function ServicesAdmin({ services }: { services: ServiceItem[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<ServiceDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [deletedUndo, setDeletedUndo] = useState<{ id: number; name: string } | null>(null);

  async function handleReorder(id: number, direction: "up" | "down") {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await adminReorderServiceAction(id, direction);
      if (!res.ok) setFeedback({ kind: "error", text: res.error });
      else router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo reordenar el servicio." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggle(id: number, nextVisible: boolean) {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await adminToggleServiceAction(id, nextVisible);
      if (!res.ok) setFeedback({ kind: "error", text: res.error });
      else router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo cambiar la visibilidad." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(svc: ServiceItem) {
    setBusyId(svc.id);
    setFeedback(null);
    try {
      const res = await adminDeleteServiceAction(svc.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        setDeletedUndo({ id: svc.id, name: svc.name });
        if (editing?.id === svc.id) setEditing(null);
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar el servicio." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleUndoDelete() {
    if (!deletedUndo) return;
    setBusyId(deletedUndo.id);
    setFeedback(null);
    try {
      const res = await adminRestoreServiceAction(deletedUndo.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        setFeedback({ kind: "ok", text: `Se restauró "${deletedUndo.name}".` });
        setDeletedUndo(null);
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudo restaurar el servicio." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFeedback(null);

    const parsedPrice = editing.priceMxn.trim() ? Number(editing.priceMxn) : null;
    try {
      const res = await adminSaveServiceAction({
        id: editing.id,
        name: editing.name,
        slug: editing.slug || undefined,
        category: editing.category,
        durationMin: editing.durationMin,
        bufferMin: editing.bufferMin,
        priceMxn: parsedPrice && Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : null,
        modalities: editing.modalities,
        summary: editing.summary,
        description: editing.description,
        benefits: editing.benefitsText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        faq: editing.faq.filter((f) => f.q.trim() && f.a.trim()),
        imageUrl: editing.imageUrl,
        visible: editing.visible,
      });

      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        setFeedback({
          kind: "ok",
          text: editing.id ? "Servicio actualizado." : "Servicio creado.",
        });
        setEditing(null);
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudo guardar el servicio." });
    } finally {
      setSaving(false);
    }
  }

  function toggleModality(mod: Modality) {
    if (!editing) return;
    const exists = editing.modalities.includes(mod);
    const next = exists
      ? editing.modalities.filter((m) => m !== mod)
      : [...editing.modalities, mod];
    setEditing({ ...editing, modalities: next });
  }

  return (
    <div className="space-y-5">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm tabular-nums text-ink-soft">
          {services.filter((s) => s.visible).length} visibles de {services.length}
        </p>
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setEditing(emptyDraft());
          }}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
        >
          <Icon name="plus" className="h-4 w-4" />
          Nuevo servicio
        </button>
      </div>

      {/* Banner de deshacer eliminación */}
      {deletedUndo ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm"
        >
          <span className="text-ink">
            Se eliminó <span className="font-medium">{deletedUndo.name}</span>.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyId === deletedUndo.id}
              onClick={handleUndoDelete}
              className="inline-flex h-8 items-center rounded-lg bg-mist px-3 text-xs font-medium text-sage-dark transition-colors hover:bg-mist-deep disabled:opacity-60"
            >
              Deshacer
            </button>
            <button
              type="button"
              onClick={() => setDeletedUndo(null)}
              className="text-xs text-ink-soft hover:text-ink"
            >
              Cerrar
            </button>
          </div>
        </div>
      ) : null}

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

      {/* Formulario de creación / edición */}
      {editing ? (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-ink/15 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-ink/10 pb-3">
            <h2 className="font-display text-lg font-medium text-ink">
              {editing.id ? "Editar servicio" : "Nuevo servicio"}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-ink-soft hover:text-ink"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-ink">Nombre</span>
              <input
                type="text"
                required
                minLength={3}
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink">Categoría</span>
              <input
                type="text"
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                placeholder="Terapia"
                className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <label className="block text-sm sm:col-span-2">
              <span className="font-medium text-ink">URL (slug opcional)</span>
              <input
                type="text"
                value={editing.slug}
                onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                placeholder="se-genera-automaticamente"
                className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink">Duración (min)</span>
              <input
                type="number"
                min={15}
                max={480}
                required
                value={editing.durationMin}
                onChange={(e) =>
                  setEditing({ ...editing, durationMin: Number(e.target.value) || 50 })
                }
                className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink">Buffer (min)</span>
              <input
                type="number"
                min={0}
                max={120}
                required
                value={editing.bufferMin}
                onChange={(e) =>
                  setEditing({ ...editing, bufferMin: Number(e.target.value) || 0 })
                }
                className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block text-sm">
              <span className="font-medium text-ink">Precio MXN (opcional)</span>
              <input
                type="number"
                min={0}
                value={editing.priceMxn}
                onChange={(e) => setEditing({ ...editing, priceMxn: e.target.value })}
                placeholder="Ej. 850"
                className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
              />
            </label>

            <div className="sm:col-span-2">
              <span className="block text-sm font-medium text-ink">Modalidades</span>
              <div className="mt-2.5 flex flex-wrap gap-4">
                {(["presencial", "enlinea"] as const).map((mod) => (
                  <label key={mod} className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={editing.modalities.includes(mod)}
                      onChange={() => toggleModality(mod)}
                      className="h-4 w-4 rounded border-ink/25 accent-sage"
                    />
                    {modalityLabel(mod)}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <ImageUploadField
            id="svc-image-url"
            label="Imagen del servicio"
            hint="JPG, PNG o WebP (máx. 5 MB)"
            value={editing.imageUrl}
            onChange={(url) => setEditing({ ...editing, imageUrl: url })}
          />

          <label className="block text-sm">
            <span className="font-medium text-ink">Resumen breve</span>
            <input
              type="text"
              value={editing.summary}
              onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-ink">Descripción completa</span>
            <textarea
              rows={4}
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink focus:border-sage focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-ink">Beneficios o puntos clave (uno por línea)</span>
            <textarea
              rows={3}
              value={editing.benefitsText}
              onChange={(e) => setEditing({ ...editing, benefitsText: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink focus:border-sage focus:outline-none"
            />
          </label>

          {/* Preguntas frecuentes del servicio */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">Preguntas frecuentes (opcional)</span>
              <button
                type="button"
                onClick={() =>
                  setEditing({ ...editing, faq: [...editing.faq, { q: "", a: "" }] })
                }
                className="text-xs font-medium text-sage hover:text-sage-dark"
              >
                Agregar pregunta
              </button>
            </div>
            {editing.faq.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-lg border border-ink/10 bg-sand/40 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-soft">Pregunta {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        faq: editing.faq.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-xs text-ink-soft hover:text-terracotta-dark"
                  >
                    Quitar
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Pregunta"
                  value={item.q}
                  onChange={(e) => {
                    const next = editing.faq.slice();
                    next[idx] = { ...next[idx], q: e.target.value };
                    setEditing({ ...editing, faq: next });
                  }}
                  className="h-9 rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                />
                <textarea
                  rows={2}
                  placeholder="Respuesta"
                  value={item.a}
                  onChange={(e) => {
                    const next = editing.faq.slice();
                    next[idx] = { ...next[idx], a: e.target.value };
                    setEditing({ ...editing, faq: next });
                  }}
                  className="rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </div>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={editing.visible}
              onChange={(e) => setEditing({ ...editing, visible: e.target.checked })}
              className="h-4 w-4 rounded border-ink/25 accent-sage"
            />
            Visible en el sitio público
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
            >
              {saving ? "Guardando…" : "Guardar servicio"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft transition-colors hover:text-ink"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      {/* Lista de servicios */}
      {services.length === 0 ? (
        <div className="rounded-xl border border-ink/10 bg-white px-5 py-10 text-center text-sm text-ink-soft">
          Aún no hay servicios registrados.
        </div>
      ) : (
        <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-white">
          {services.map((svc, idx) => {
            const price = formatPriceMxn(svc.priceMxn);
            const busy = busyId === svc.id;
            return (
              <div
                key={svc.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-sand">
                    {svc.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={svc.imageUrl}
                        alt={svc.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-ink-soft">
                        —
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-medium text-ink">{svc.name}</h3>
                      {!svc.visible ? (
                        <span className="rounded-full bg-sand px-2 py-0.5 text-xs text-ink-soft">
                          Oculto
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs tabular-nums text-ink-soft">
                      {svc.category} · {svc.durationMin} min (+{svc.bufferMin} min)
                      {price ? ` · ${price}` : ""} · {svc.modalities.map(modalityLabel).join(" / ")}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                  <button
                    type="button"
                    disabled={busy || idx === 0}
                    onClick={() => handleReorder(svc.id, "up")}
                    aria-label={`Subir ${svc.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/15 bg-white text-ink-soft transition-colors hover:bg-sand hover:text-ink disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={busy || idx === services.length - 1}
                    onClick={() => handleReorder(svc.id, "down")}
                    aria-label={`Bajar ${svc.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/15 bg-white text-ink-soft transition-colors hover:bg-sand hover:text-ink disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggle(svc.id, !svc.visible)}
                    className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink disabled:opacity-50"
                  >
                    {svc.visible ? "Ocultar" : "Mostrar"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setFeedback(null);
                      setEditing(toDraft(svc));
                    }}
                    className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-mist disabled:opacity-50"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(svc)}
                    aria-label={`Eliminar ${svc.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/15 bg-white text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark disabled:opacity-50"
                  >
                    <Icon name="trash" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
