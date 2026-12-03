"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ArticleView, ResourceView, ServiceView } from "@/lib/content";
import {
  deleteArticle,
  deleteResource,
  restoreArticle,
  restoreResource,
  setArticleStatus,
  setResourceStatus,
} from "@/lib/content/actions";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui";
import { ArticleForm } from "./content/ArticleForm";
import { ResourceForm } from "./content/ResourceForm";

type TabKey = "articulos" | "recursos";

const TABS: { key: TabKey; label: string }[] = [
  { key: "articulos", label: "Blog (Artículos)" },
  { key: "recursos", label: "Zona gratuita" },
];

const statusChip: Record<string, string> = {
  publicado: "bg-sage/15 text-sage-dark",
  programado: "bg-terracotta/15 text-terracotta-dark",
  borrador: "bg-mist text-ink-soft",
};

/**
 * Gestor opcional de Blog y Zona gratuita (`/admin/contenido`).
 * Solo aparece en el menú cuando alguna de esas secciones está encendida en `Mi sitio`.
 * Servicios vive exclusivamente en `/admin/servicios` y Cursos fue retirado.
 */
export function ContentHub({
  articles,
  resources,
  services,
  isAdmin,
  initialTab,
  initialEdit,
}: {
  articles: ArticleView[];
  resources: ResourceView[];
  services: ServiceView[];
  isAdmin: boolean;
  initialTab?: string;
  initialEdit?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>(
    initialTab === "recursos" ? "recursos" : "articulos",
  );
  const [editing, setEditing] = useState<{ kind: TabKey; slug: string } | null>(() =>
    initialEdit
      ? {
          kind:
            initialTab === "recursos"
              ? "recursos"
              : articles.some((a) => a.slug === initialEdit)
                ? "articulos"
                : "recursos",
          slug: initialEdit,
        }
      : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastDeleted, setLastDeleted] = useState<{ kind: TabKey; slug: string; name: string } | null>(
    null,
  );

  const serviceOptions = services.map((s) => ({ key: s.slug, label: s.name }));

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

  function onDelete(kind: TabKey, slug: string, name: string) {
    if (!window.confirm(`¿Eliminar «${name}»? Podrás deshacerlo.`)) return;
    void run(async () => {
      const res = kind === "articulos" ? await deleteArticle(slug) : await deleteResource(slug);
      if (res.ok) setLastDeleted({ kind, slug, name });
      return res;
    });
  }

  function onUndo() {
    if (!lastDeleted) return;
    const { kind, slug } = lastDeleted;
    void run(async () => {
      const res = kind === "articulos" ? await restoreArticle(slug) : await restoreResource(slug);
      if (res.ok) setLastDeleted(null);
      return res;
    });
  }

  if (editing) {
    return (
      <div className="rounded-(--radius-card) border border-ink/10 bg-white p-6">
        {editing.kind === "articulos" ? (
          <ArticleForm
            initial={editing.slug ? articles.find((a) => a.slug === editing.slug) ?? null : null}
            onSaved={() => {
              setEditing(null);
              router.refresh();
            }}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <ResourceForm
            initial={editing.slug ? resources.find((r) => r.slug === editing.slug) ?? null : null}
            serviceOptions={serviceOptions}
            onSaved={() => {
              setEditing(null);
              router.refresh();
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </div>
    );
  }

  const btn =
    "inline-flex min-h-11 items-center rounded-(--radius-btn) border border-ink/15 bg-white px-3.5 text-sm font-semibold text-ink-soft hover:border-sage hover:text-sage disabled:opacity-40";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-ink/10 bg-white p-3">
        <div role="tablist" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "min-h-11 rounded-(--radius-btn) px-4 py-2 text-sm font-semibold transition-colors",
                tab === t.key ? "bg-sage text-white" : "bg-mist/50 text-ink-soft hover:bg-mist hover:text-ink",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setEditing({ kind: tab, slug: "" })}
          className="btn inline-flex min-h-11 items-center rounded-(--radius-btn) bg-terracotta px-4 py-2 text-sm font-semibold text-ink hover:bg-terracotta-dark"
        >
          {tab === "articulos" ? "+ Nuevo artículo" : "+ Nuevo recurso"}
        </button>
      </div>

      {error ? (
        <p role="alert" className="rounded-(--radius-btn) bg-terracotta/10 px-4 py-3 text-sm font-semibold text-terracotta-dark">
          {error}
        </p>
      ) : null}

      {lastDeleted ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-sage/30 bg-sage/10 px-4 py-3 text-sm text-ink">
          <p>Se eliminó <strong>{lastDeleted.name}</strong>.</p>
          <button
            type="button"
            disabled={busy}
            onClick={onUndo}
            className="btn inline-flex min-h-11 items-center gap-2 rounded-(--radius-btn) bg-sage px-4 py-2 text-sm font-semibold text-white hover:bg-sage-dark"
          >
            <Icon name="arrow" className="h-4 w-4 rotate-180" />
            Deshacer
          </button>
        </div>
      ) : null}

      {tab === "articulos" ? (
        <ul className="space-y-2.5">
          {articles.map((a) => (
            <li key={a.slug} className="flex flex-wrap items-center gap-3 rounded-(--radius-card) border border-ink/10 bg-white px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{a.title}</p>
                <p className="text-xs text-ink-soft">{a.category} · {a.date}</p>
              </div>
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", statusChip[a.status] ?? "bg-mist")}>
                {a.status}
              </span>
              <button
                type="button"
                className={btn}
                disabled={busy}
                onClick={() =>
                  void run(() => setArticleStatus(a.slug, a.status === "publicado" ? "borrador" : "publicado", null))
                }
              >
                {a.status === "publicado" ? "Pasar a borrador" : "Publicar"}
              </button>
              <button type="button" className={btn} onClick={() => setEditing({ kind: "articulos", slug: a.slug })}>
                Editar
              </button>
              <a href={`/aprende/${a.slug}?preview=1`} target="_blank" rel="noopener" className={cn(btn, "no-underline")}>
                Ver
              </a>
              {isAdmin ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete("articulos", a.slug, a.title)}
                  className="inline-flex min-h-11 items-center rounded-(--radius-btn) border border-terracotta/40 bg-white px-3.5 text-sm font-semibold text-terracotta-dark hover:bg-terracotta/10"
                >
                  Eliminar
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-2.5">
          {resources.map((r) => (
            <li key={r.slug} className="flex flex-wrap items-center gap-3 rounded-(--radius-card) border border-ink/10 bg-white px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{r.title}</p>
                <p className="text-xs text-ink-soft">{r.category} · {r.minutes} min · {r.level}</p>
              </div>
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", statusChip[r.status] ?? "bg-mist")}>
                {r.status}
              </span>
              <button
                type="button"
                className={btn}
                disabled={busy}
                onClick={() =>
                  void run(() => setResourceStatus(r.slug, r.status === "publicado" ? "borrador" : "publicado", null))
                }
              >
                {r.status === "publicado" ? "Pasar a borrador" : "Publicar"}
              </button>
              <button type="button" className={btn} onClick={() => setEditing({ kind: "recursos", slug: r.slug })}>
                Editar
              </button>
              <a href={`/gratis/${r.slug}?preview=1`} target="_blank" rel="noopener" className={cn(btn, "no-underline")}>
                Ver
              </a>
              {isAdmin ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete("recursos", r.slug, r.title)}
                  className="inline-flex min-h-11 items-center rounded-(--radius-btn) border border-terracotta/40 bg-white px-3.5 text-sm font-semibold text-terracotta-dark hover:bg-terracotta/10"
                >
                  Eliminar
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
