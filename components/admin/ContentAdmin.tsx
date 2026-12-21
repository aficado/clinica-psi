"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  deleteCategoryAction,
  deleteContentItemAction,
  saveCategoryAction,
  saveContentItemAction,
} from "@/lib/actions";
import type {
  ContentCategory,
  ContentItem,
  ContentKind,
  ContentSection,
  ContentStatus,
} from "@/lib/content";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { Icon } from "@/components/ui";
import { cn } from "@/lib/utils";

type TabId = "actividad" | "preventivo" | "categorias";
type UploadPhase = "idle" | "uploading" | "processing" | "error";

const MAX_VIDEO_BYTES = 300 * 1024 * 1024;

interface ItemDraft {
  id?: number;
  section: ContentSection;
  kind: ContentKind;
  categoryId: number;
  title: string;
  summary: string;
  bodyMarkdown: string;
  videoFile: string;
  videoDurationSec: number;
  videoSizeBytes: number;
  coverImageUrl: string;
  position: string;
  status: ContentStatus;
}

interface CategoryDraft {
  id?: number;
  section: ContentSection;
  name: string;
  description: string;
  position: string;
  visible: boolean;
  itemCount: number;
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "";
  const total = Math.round(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isAllowedVideoFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (mime === "video/mp4" || mime === "video/webm") return true;
  const lowerName = file.name.toLowerCase();
  return lowerName.endsWith(".mp4") || lowerName.endsWith(".webm");
}

function emptyItemDraft(section: ContentSection, sectionCategories: ContentCategory[]): ItemDraft {
  return {
    section,
    kind: section === "actividad" ? "video" : "articulo",
    categoryId: sectionCategories[0]?.id ?? 0,
    title: "",
    summary: "",
    bodyMarkdown: "",
    videoFile: "",
    videoDurationSec: 0,
    videoSizeBytes: 0,
    coverImageUrl: "",
    position: "",
    status: "borrador",
  };
}

function itemToDraft(item: ContentItem): ItemDraft {
  return {
    id: item.id,
    section: item.section,
    kind: item.kind,
    categoryId: item.categoryId,
    title: item.title,
    summary: item.summary,
    bodyMarkdown: item.bodyMarkdown,
    videoFile: item.videoFile,
    videoDurationSec: item.videoDurationSec,
    videoSizeBytes: item.videoSizeBytes,
    coverImageUrl: item.coverImageUrl,
    position: String(item.position),
    status: item.status,
  };
}

function emptyCategoryDraft(section: ContentSection): CategoryDraft {
  return {
    section,
    name: "",
    description: "",
    position: "",
    visible: true,
    itemCount: 0,
  };
}

function categoryToDraft(cat: ContentCategory): CategoryDraft {
  return {
    id: cat.id,
    section: cat.section,
    name: cat.name,
    description: cat.description,
    position: String(cat.position),
    visible: cat.visible,
    itemCount: cat.itemCount,
  };
}

export function ContentAdmin({
  categories,
  items,
  directAccessSlug,
}: {
  categories: ContentCategory[];
  items: ContentItem[];
  directAccessSlug: string;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>("actividad");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const [editingItem, setEditingItem] = useState<ItemDraft | null>(null);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<number | null>(null);

  const [editingCategory, setEditingCategory] = useState<CategoryDraft | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (xhrRef.current) {
        xhrRef.current.abort();
        xhrRef.current = null;
      }
    };
  }, []);

  const activityCategories = useMemo(
    () => categories.filter((c) => c.section === "actividad"),
    [categories],
  );
  const preventiveCategories = useMemo(
    () => categories.filter((c) => c.section === "preventivo"),
    [categories],
  );
  const activityItems = useMemo(
    () => items.filter((i) => i.section === "actividad"),
    [items],
  );
  const preventiveItems = useMemo(
    () => items.filter((i) => i.section === "preventivo"),
    [items],
  );

  const currentSection: ContentSection = activeTab === "preventivo" ? "preventivo" : "actividad";
  const sectionCategories =
    currentSection === "actividad" ? activityCategories : preventiveCategories;
  const sectionItems = currentSection === "actividad" ? activityItems : preventiveItems;

  const filteredItems = useMemo(() => {
    if (categoryFilter === "all") return sectionItems;
    return sectionItems.filter((i) => String(i.categoryId) === categoryFilter);
  }, [sectionItems, categoryFilter]);
  const publishedCount = sectionItems.filter((i) => i.status === "publicado").length;
  const draftCount = sectionItems.filter((i) => i.status === "borrador").length;

  function abortActiveUpload() {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
    setUploadPhase("idle");
    setUploadProgress(0);
    setUploadError(null);
    if (videoInputRef.current) videoInputRef.current.value = "";
  }

  function switchTab(next: TabId) {
    abortActiveUpload();
    setActiveTab(next);
    setCategoryFilter("all");
    setEditingItem(null);
    setEditingCategory(null);
    setConfirmDeleteItemId(null);
    setConfirmDeleteCatId(null);
    setFeedback(null);
  }

  function openNewItem(section: ContentSection) {
    abortActiveUpload();
    setFeedback(null);
    setConfirmDeleteItemId(null);
    const cats = section === "actividad" ? activityCategories : preventiveCategories;
    setEditingItem(emptyItemDraft(section, cats));
  }

  function openEditItem(item: ContentItem) {
    abortActiveUpload();
    setFeedback(null);
    setConfirmDeleteItemId(null);
    setEditingItem(itemToDraft(item));
  }

  function closeItemForm() {
    abortActiveUpload();
    setEditingItem(null);
  }

  function handleVideoFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !editingItem) return;

    setUploadError(null);
    setFeedback(null);

    if (!isAllowedVideoFile(file)) {
      setUploadPhase("error");
      setUploadError("Solo se permiten videos en formato MP4 o WebM.");
      if (videoInputRef.current) videoInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      setUploadPhase("error");
      setUploadError("El archivo supera el límite de 300 MB.");
      if (videoInputRef.current) videoInputRef.current.value = "";
      return;
    }

    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    setUploadPhase("uploading");
    setUploadProgress(0);

    xhr.open("POST", "/api/media/video/upload");

    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable) return;
      const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
      setUploadProgress(pct);
      if (ev.loaded >= ev.total) {
        setUploadPhase("processing");
      }
    };

    xhr.upload.onload = () => {
      setUploadProgress(100);
      setUploadPhase("processing");
    };

    xhr.onload = () => {
      xhrRef.current = null;
      if (videoInputRef.current) videoInputRef.current.value = "";

      let payload: {
        ok?: boolean;
        fileName?: string;
        durationSec?: number;
        sizeBytes?: number;
        streamUrl?: string;
        error?: string;
      } = {};

      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        setUploadPhase("error");
        setUploadError("Respuesta inválida del servidor al subir el video.");
        return;
      }

      if (xhr.status >= 200 && xhr.status < 300 && payload.ok && payload.fileName) {
        setEditingItem((prev) =>
          prev
            ? {
                ...prev,
                videoFile: payload.fileName ?? "",
                videoDurationSec: Number(payload.durationSec ?? 0),
                videoSizeBytes: Number(payload.sizeBytes ?? 0),
              }
            : prev,
        );
        setUploadPhase("idle");
        setUploadProgress(0);
        setUploadError(null);
      } else {
        setUploadPhase("error");
        setUploadProgress(0);
        setUploadError(payload.error ?? "No se pudo procesar el video.");
      }
    };

    xhr.onerror = () => {
      xhrRef.current = null;
      if (videoInputRef.current) videoInputRef.current.value = "";
      setUploadPhase("error");
      setUploadProgress(0);
      setUploadError("Error de red durante la subida del video.");
    };

    xhr.onabort = () => {
      xhrRef.current = null;
      if (videoInputRef.current) videoInputRef.current.value = "";
    };

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  }

  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    if (uploadPhase === "uploading" || uploadPhase === "processing") {
      setFeedback({
        kind: "error",
        text: "Espera a que termine la subida y optimización del video antes de guardar.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const trimmedPos = editingItem.position.trim();
    const parsedPos = trimmedPos !== "" ? Number(trimmedPos) : undefined;
    if (parsedPos !== undefined && (!Number.isInteger(parsedPos) || parsedPos < 0)) {
      setFeedback({ kind: "error", text: "El orden debe ser un número entero mayor o igual a 0." });
      setSaving(false);
      return;
    }

    try {
      const res = await saveContentItemAction({
        id: editingItem.id,
        section: editingItem.section,
        kind: editingItem.section === "actividad" ? "video" : editingItem.kind,
        categoryId: editingItem.categoryId,
        title: editingItem.title,
        summary: editingItem.summary,
        bodyMarkdown: editingItem.bodyMarkdown,
        videoFile: editingItem.kind === "video" ? editingItem.videoFile : "",
        videoDurationSec: editingItem.kind === "video" ? editingItem.videoDurationSec : 0,
        videoSizeBytes: editingItem.kind === "video" ? editingItem.videoSizeBytes : 0,
        coverImageUrl: editingItem.coverImageUrl,
        position: parsedPos,
        status: editingItem.status,
      });

      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        setFeedback({
          kind: "ok",
          text: editingItem.id ? "Pieza actualizada." : "Pieza creada.",
        });
        setEditingItem(null);
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudo guardar la pieza." });
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(item: ContentItem) {
    setBusyId(item.id);
    setFeedback(null);
    const nextStatus: ContentStatus = item.status === "publicado" ? "borrador" : "publicado";
    try {
      const res = await saveContentItemAction({
        id: item.id,
        section: item.section,
        kind: item.kind,
        categoryId: item.categoryId,
        title: item.title,
        slug: item.slug,
        summary: item.summary,
        bodyMarkdown: item.bodyMarkdown,
        videoFile: item.videoFile,
        videoDurationSec: item.videoDurationSec,
        videoSizeBytes: item.videoSizeBytes,
        coverImageUrl: item.coverImageUrl,
        position: item.position,
        status: nextStatus,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        setFeedback({
          kind: "ok",
          text:
            nextStatus === "publicado"
              ? `"${item.title}" ahora está publicado.`
              : `"${item.title}" pasó a borrador.`,
        });
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudo cambiar el estado." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteItem(id: number, title: string) {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await deleteContentItemAction(id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        setFeedback({ kind: "ok", text: `Se eliminó "${title}".` });
        setConfirmDeleteItemId(null);
        if (editingItem?.id === id) closeItemForm();
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar la pieza." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCategory) return;

    setSaving(true);
    setFeedback(null);

    const trimmedPos = editingCategory.position.trim();
    const parsedPos = trimmedPos !== "" ? Number(trimmedPos) : undefined;
    if (parsedPos !== undefined && (!Number.isInteger(parsedPos) || parsedPos < 0)) {
      setFeedback({ kind: "error", text: "El orden debe ser un número entero mayor o igual a 0." });
      setSaving(false);
      return;
    }

    try {
      const res = await saveCategoryAction({
        id: editingCategory.id,
        section: editingCategory.section,
        name: editingCategory.name,
        description: editingCategory.description,
        position: parsedPos,
        visible: editingCategory.visible,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        setFeedback({
          kind: "ok",
          text: editingCategory.id ? "Categoría actualizada." : "Categoría creada.",
        });
        setEditingCategory(null);
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudo guardar la categoría." });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleCategoryVisible(cat: ContentCategory) {
    setBusyId(cat.id);
    setFeedback(null);
    try {
      const res = await saveCategoryAction({
        id: cat.id,
        section: cat.section,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        position: cat.position,
        visible: !cat.visible,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudo actualizar la visibilidad." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteCategory(cat: ContentCategory) {
    setBusyId(cat.id);
    setFeedback(null);
    try {
      const res = await deleteCategoryAction(cat.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        setFeedback({ kind: "ok", text: `Se eliminó la categoría "${cat.name}".` });
        setConfirmDeleteCatId(null);
        if (editingCategory?.id === cat.id) setEditingCategory(null);
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar la categoría." });
    } finally {
      setBusyId(null);
    }
  }

  const formCategories = editingItem
    ? editingItem.section === "actividad"
      ? activityCategories
      : preventiveCategories
    : [];
  const isUploadingVideo = uploadPhase === "uploading" || uploadPhase === "processing";

  const tabs: Array<{ id: TabId; label: string; count: number }> = [
    { id: "actividad", label: "Actividades gratuitas (videos)", count: activityItems.length },
    {
      id: "preventivo",
      label: "Contenido preventivo (artículos y videos)",
      count: preventiveItems.length,
    },
    { id: "categorias", label: "Categorías", count: categories.length },
  ];

  return (
    <div className="space-y-5">
      {/* Pestañas */}
      <div
        role="tablist"
        aria-label="Secciones de contenido"
        className="flex flex-wrap gap-2 border-b border-ink/10 pb-3"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(tab.id)}
              className={cn(
                "inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 py-2 text-left text-sm transition-colors",
                active
                  ? "bg-sage font-medium text-white"
                  : "border border-ink/15 bg-white text-ink-soft hover:bg-mist hover:text-ink",
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-xs tabular-nums leading-none",
                  active ? "bg-white/20 text-white" : "bg-sand text-ink-soft",
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mensajes de estado */}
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
            className="shrink-0 text-xs text-ink-soft hover:text-ink"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      {/* Vista de Actividades / Preventivo */}
      {activeTab !== "categorias" ? (
        <div className="space-y-5">
          {/* Barra de acciones */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm tabular-nums text-ink-soft">
                {publishedCount} {publishedCount === 1 ? "publicada" : "publicadas"} ·{" "}
                {draftCount} {draftCount === 1 ? "borrador" : "borradores"}
              </p>
              {sectionCategories.length > 0 ? (
                <select
                  aria-label="Filtrar por categoría"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-9 rounded-lg border border-ink/15 bg-white px-2.5 text-xs text-ink focus:border-sage focus:outline-none"
                >
                  <option value="all">Todas las categorías</option>
                  {sectionCategories.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={currentSection === "actividad" ? "/actividades" : "/bienestar"}
                target="_blank"
                rel="noopener noreferrer"
                className="no-underline inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-mist hover:text-ink"
              >
                Ver sección
              </a>
              <button
                type="button"
                onClick={() => openNewItem(currentSection)}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
              >
                <Icon name="plus" className="h-4 w-4" />
                {currentSection === "actividad" ? "Nueva actividad" : "Nueva pieza"}
              </button>
            </div>
          </div>

          {/* Formulario de creación / edición de pieza */}
          {editingItem ? (
            <form
              onSubmit={handleSaveItem}
              className="space-y-5 rounded-xl border border-ink/15 bg-white p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3 border-b border-ink/10 pb-3">
                <h2 className="font-display text-lg font-medium text-ink">
                  {editingItem.id
                    ? editingItem.section === "actividad"
                      ? "Editar actividad"
                      : "Editar pieza preventiva"
                    : editingItem.section === "actividad"
                      ? "Nueva actividad gratuita"
                      : "Nueva pieza preventiva"}
                </h2>
                <button
                  type="button"
                  onClick={closeItemForm}
                  className="text-xs text-ink-soft hover:text-ink"
                >
                  Cancelar
                </button>
              </div>

              {formCategories.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-sm text-ink">
                  <span>Primero crea al menos una categoría para esta sección.</span>
                  <button
                    type="button"
                    onClick={() => {
                      switchTab("categorias");
                      setEditingCategory(emptyCategoryDraft(editingItem.section));
                    }}
                    className="inline-flex h-8 items-center rounded-lg bg-white px-3 text-xs font-medium text-ink border border-ink/15 hover:bg-mist"
                  >
                    Ir a categorías
                  </button>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-sm sm:col-span-2">
                  <span className="font-medium text-ink">Título</span>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={140}
                    value={editingItem.title}
                    onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                    placeholder={
                      editingItem.section === "actividad"
                        ? "Ej. Respiración 4-7-8 para bajar la tensión"
                        : "Ej. Guía práctica para dormir mejor"
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>

                <label className="block text-sm">
                  <span className="font-medium text-ink">Categoría</span>
                  <select
                    required
                    value={editingItem.categoryId || ""}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, categoryId: Number(e.target.value) })
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                  >
                    {formCategories.length === 0 ? (
                      <option value="">Sin categorías</option>
                    ) : null}
                    {formCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                        {!cat.visible ? " (oculta)" : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <div>
                  <span className="block text-sm font-medium text-ink">Tipo</span>
                  {editingItem.section === "actividad" ? (
                    <div className="mt-1.5 flex h-10 items-center rounded-lg border border-ink/10 bg-sand/50 px-3 text-sm text-ink-soft">
                      Video (fijo para actividades gratuitas)
                    </div>
                  ) : (
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: "articulo", label: "Artículo" },
                          { id: "video", label: "Video" },
                        ] as const
                      ).map((opt) => {
                        const selected = editingItem.kind === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (opt.id !== "video") abortActiveUpload();
                              setEditingItem({ ...editingItem, kind: opt.id });
                            }}
                            className={cn(
                              "h-10 rounded-lg border text-sm font-medium transition-colors",
                              selected
                                ? "border-sage bg-mist text-sage-dark"
                                : "border-ink/15 bg-white text-ink-soft hover:bg-sand hover:text-ink",
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <label className="block text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-ink">Resumen</span>
                  <span className="text-xs tabular-nums text-ink-soft">
                    {editingItem.summary.length}/400
                  </span>
                </div>
                <textarea
                  rows={2}
                  required
                  minLength={10}
                  maxLength={400}
                  value={editingItem.summary}
                  onChange={(e) => setEditingItem({ ...editingItem, summary: e.target.value })}
                  placeholder="Descripción breve que aparece en las tarjetas y en el enlace compartido."
                  className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="font-medium text-ink">Estado</span>
                  <select
                    value={editingItem.status}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        status: e.target.value === "publicado" ? "publicado" : "borrador",
                      })
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                  >
                    <option value="borrador">Borrador (solo visible en admin)</option>
                    <option value="publicado">Publicado (visible al público)</option>
                  </select>
                </label>

                <label className="block text-sm">
                  <span className="font-medium text-ink">Orden (numérico)</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={editingItem.position}
                    onChange={(e) => setEditingItem({ ...editingItem, position: e.target.value })}
                    placeholder="Automático"
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>
              </div>

              {/* Bloque de video */}
              {editingItem.kind === "video" ? (
                <div className="space-y-3 rounded-xl border border-ink/10 bg-sand/40 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-ink">Archivo de video</span>
                    <span className="text-xs text-ink-soft">MP4/WebM · máx. 300 MB</span>
                  </div>

                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/webm,.mp4,.webm"
                    onChange={handleVideoFileSelect}
                    className="sr-only"
                    tabIndex={-1}
                  />

                  {isUploadingVideo ? (
                    <div className="space-y-2 rounded-lg border border-ink/10 bg-white p-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-ink">
                          {uploadPhase === "processing"
                            ? "Optimizando video (720p)..."
                            : `Subiendo video (${uploadProgress}%)`}
                        </span>
                        <button
                          type="button"
                          onClick={abortActiveUpload}
                          className="text-ink-soft hover:text-terracotta-dark"
                        >
                          Cancelar
                        </button>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-sand">
                        <div
                          className={cn(
                            "h-full rounded-full bg-sage transition-all duration-150",
                            uploadPhase === "processing" && "animate-pulse",
                          )}
                          style={{
                            width: `${uploadPhase === "processing" ? 100 : uploadProgress}%`,
                          }}
                        />
                      </div>
                    </div>
                  ) : editingItem.videoFile ? (
                    <div className="space-y-3">
                      <video
                        key={editingItem.videoFile}
                        controls
                        preload="metadata"
                        src={`/api/media/video/${editingItem.videoFile}`}
                        className="w-full max-w-lg rounded-lg border border-ink/10 bg-black"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs tabular-nums text-ink-soft">
                          <span className="font-medium text-ink">{editingItem.videoFile}</span>
                          {formatDuration(editingItem.videoDurationSec)
                            ? ` · ${formatDuration(editingItem.videoDurationSec)}`
                            : ""}
                          {formatFileSize(editingItem.videoSizeBytes)
                            ? ` · ${formatFileSize(editingItem.videoSizeBytes)}`
                            : ""}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => videoInputRef.current?.click()}
                            className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-mist"
                          >
                            Reemplazar video
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadError(null);
                              setEditingItem({
                                ...editingItem,
                                videoFile: "",
                                videoDurationSec: 0,
                                videoSizeBytes: 0,
                              });
                            }}
                            className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs text-ink-soft transition-colors hover:bg-mist hover:text-terracotta-dark"
                          >
                            Quitar video
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-mist"
                      >
                        Seleccionar video
                      </button>
                      <span className="text-xs text-ink-soft">
                        Se optimiza automáticamente a 720p para reproducirse rápido en móvil.
                      </span>
                    </div>
                  )}

                  {uploadError ? (
                    <p role="alert" className="text-xs text-terracotta-dark">
                      {uploadError}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* Texto / Artículo o notas adicionales */}
              <label className="block text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-ink">
                    {editingItem.kind === "articulo"
                      ? "Contenido del artículo"
                      : "Notas adicionales (opcional)"}
                  </span>
                  <span className="text-xs text-ink-soft">
                    Formato simple: ## Subtítulo y - lista
                  </span>
                </div>
                <textarea
                  rows={editingItem.kind === "articulo" ? 10 : 4}
                  value={editingItem.bodyMarkdown}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, bodyMarkdown: e.target.value })
                  }
                  placeholder={
                    editingItem.kind === "articulo"
                      ? "## Idea principal\n\nEscribe aquí tu guía en lenguaje claro.\n\n- Primer paso\n- Segundo paso"
                      : "Recomendaciones breves para realizar la actividad..."
                  }
                  className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                />
              </label>

              {/* Portada opcional */}
              <ImageUploadField
                id="content-cover-url"
                label="Portada (opcional)"
                hint="JPG, PNG o WebP (máx. 5 MB)"
                value={editingItem.coverImageUrl}
                onChange={(url) => setEditingItem({ ...editingItem, coverImageUrl: url })}
              />

              {/* Botones del formulario */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving || isUploadingVideo || formCategories.length === 0}
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                  >
                    {saving ? "Guardando…" : editingItem.id ? "Guardar cambios" : "Guardar pieza"}
                  </button>
                  <button
                    type="button"
                    onClick={closeItemForm}
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft transition-colors hover:text-ink"
                  >
                    Cancelar
                  </button>
                </div>

                {editingItem.id ? (
                  confirmDeleteItemId === editingItem.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-ink-soft">¿Eliminar esta pieza?</span>
                      <button
                        type="button"
                        disabled={busyId === editingItem.id}
                        onClick={() => handleDeleteItem(editingItem.id!, editingItem.title)}
                        className="inline-flex h-9 items-center rounded-lg bg-terracotta px-3 text-xs font-medium text-white transition-colors hover:bg-terracotta-dark disabled:opacity-60"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteItemId(null)}
                        className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs text-ink-soft hover:text-ink"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteItemId(editingItem.id!)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />
                      Eliminar
                    </button>
                  )
                ) : null}
              </div>
            </form>
          ) : null}

          {/* Listado de piezas */}
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-ink/10 bg-white px-5 py-10 text-center text-sm text-ink-soft">
              {sectionItems.length === 0
                ? currentSection === "actividad"
                  ? "Aún no hay actividades gratuitas registradas."
                  : "Aún no hay piezas preventivas registradas."
                : "No hay piezas en esta categoría."}
            </div>
          ) : (
            <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-white">
              {filteredItems.map((item) => {
                const busy = busyId === item.id;
                const confirming = confirmDeleteItemId === item.id;
                const publicUrl =
                  item.section === "actividad"
                    ? `/actividades/${item.slug}`
                    : `/bienestar/${item.slug}`;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-sand">
                        {item.coverImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.coverImageUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[11px] font-medium text-ink-soft">
                            {item.kind === "video" ? "Video" : "Texto"}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-medium text-ink">{item.title}</h3>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-xs font-medium",
                              item.status === "publicado"
                                ? "bg-mist text-sage-dark"
                                : "bg-sand text-ink-soft",
                            )}
                          >
                            {item.status === "publicado" ? "Publicado" : "Borrador"}
                          </span>
                        </div>
                        <p className="text-xs text-ink-soft tabular-nums">
                          {item.categoryName} · {item.kind === "video" ? "Video" : "Artículo"}
                          {item.kind === "video" && formatDuration(item.videoDurationSec)
                            ? ` · ${formatDuration(item.videoDurationSec)}`
                            : ""}
                          {item.kind === "video" && formatFileSize(item.videoSizeBytes)
                            ? ` (${formatFileSize(item.videoSizeBytes)})`
                            : ""}
                          {` · Orden ${item.position}`}
                        </p>
                        <p className="line-clamp-2 text-xs text-ink-soft">{item.summary}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                      {confirming ? (
                        <>
                          <span className="text-xs text-ink-soft">¿Eliminar?</span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteItem(item.id, item.title)}
                            className="inline-flex h-8 items-center rounded-lg bg-terracotta px-2.5 text-xs font-medium text-white transition-colors hover:bg-terracotta-dark disabled:opacity-50"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItemId(null)}
                            className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs text-ink-soft hover:text-ink"
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <>
                          {item.status === "publicado" ? (
                            <a
                              href={publicUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="no-underline inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                            >
                              Ver
                            </a>
                          ) : null}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleTogglePublish(item)}
                            className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink disabled:opacity-50"
                          >
                            {item.status === "publicado" ? "A borrador" : "Publicar"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEditItem(item)}
                            className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-mist disabled:opacity-50"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeleteItemId(item.id)}
                            aria-label={`Eliminar ${item.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/15 bg-white text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark disabled:opacity-50"
                          >
                            <Icon name="trash" className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Referencia sutil al acceso directo */}
          <p className="text-xs text-ink-soft">
            Las piezas publicadas también aparecen automáticamente en el acceso directo{" "}
            <a
              href={`/${directAccessSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sage hover:text-sage-dark"
            >
              /{directAccessSlug}
            </a>
            .
          </p>
        </div>
      ) : (
        /* Pestaña de Categorías */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">
              Organiza las piezas de Actividades y Preventivo. Solo se pueden eliminar categorías vacías.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setEditingCategory(emptyCategoryDraft("actividad"));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sage px-3.5 text-xs font-medium text-white transition-colors hover:bg-sage-dark"
              >
                <Icon name="plus" className="h-3.5 w-3.5" />
                Categoría de actividad
              </button>
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setEditingCategory(emptyCategoryDraft("preventivo"));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3.5 text-xs font-medium text-ink transition-colors hover:bg-mist"
              >
                <Icon name="plus" className="h-3.5 w-3.5" />
                Categoría preventiva
              </button>
            </div>
          </div>

          {editingCategory ? (
            <form
              onSubmit={handleSaveCategory}
              className="space-y-4 rounded-xl border border-ink/15 bg-white p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3 border-b border-ink/10 pb-3">
                <h2 className="font-display text-lg font-medium text-ink">
                  {editingCategory.id ? "Editar categoría" : "Nueva categoría"}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="text-xs text-ink-soft hover:text-ink"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="block text-sm">
                  <span className="font-medium text-ink">Sección</span>
                  <select
                    value={editingCategory.section}
                    disabled={Boolean(editingCategory.id && editingCategory.itemCount > 0)}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        section: e.target.value === "preventivo" ? "preventivo" : "actividad",
                      })
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink disabled:bg-sand/50 disabled:text-ink-soft focus:border-sage focus:outline-none"
                  >
                    <option value="actividad">Actividades</option>
                    <option value="preventivo">Preventivo</option>
                  </select>
                </label>

                <label className="block text-sm sm:col-span-2">
                  <span className="font-medium text-ink">Nombre</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={editingCategory.name}
                    onChange={(e) =>
                      setEditingCategory({ ...editingCategory, name: e.target.value })
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <label className="block text-sm sm:col-span-3">
                  <span className="font-medium text-ink">Descripción (opcional)</span>
                  <input
                    type="text"
                    maxLength={280}
                    value={editingCategory.description}
                    onChange={(e) =>
                      setEditingCategory({ ...editingCategory, description: e.target.value })
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                  />
                </label>

                <label className="block text-sm">
                  <span className="font-medium text-ink">Orden</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={editingCategory.position}
                    onChange={(e) =>
                      setEditingCategory({ ...editingCategory, position: e.target.value })
                    }
                    placeholder="Auto"
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={editingCategory.visible}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, visible: e.target.checked })
                  }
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
                  {saving ? "Guardando…" : "Guardar categoría"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft transition-colors hover:text-ink"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {(
              [
                {
                  section: "actividad" as const,
                  title: "Actividades",
                  list: activityCategories,
                },
                {
                  section: "preventivo" as const,
                  title: "Preventivo",
                  list: preventiveCategories,
                },
              ]
            ).map((group) => (
              <section key={group.section} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-medium text-ink">{group.title}</h3>
                  <span className="text-xs tabular-nums text-ink-soft">
                    {group.list.length} {group.list.length === 1 ? "categoría" : "categorías"}
                  </span>
                </div>

                {group.list.length === 0 ? (
                  <div className="rounded-xl border border-ink/10 bg-white px-4 py-8 text-center text-sm text-ink-soft">
                    Sin categorías en {group.title.toLowerCase()}.
                  </div>
                ) : (
                  <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-white">
                    {group.list.map((cat) => {
                      const busy = busyId === cat.id;
                      const confirming = confirmDeleteCatId === cat.id;
                      const canDelete = cat.itemCount === 0;

                      return (
                        <div key={cat.id} className="flex flex-col gap-3 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-sm font-medium text-ink">{cat.name}</h4>
                                {!cat.visible ? (
                                  <span className="rounded-full bg-sand px-2 py-0.5 text-xs text-ink-soft">
                                    Oculta
                                  </span>
                                ) : null}
                              </div>
                              {cat.description ? (
                                <p className="text-xs text-ink-soft">{cat.description}</p>
                              ) : null}
                              <p className="text-xs tabular-nums text-ink-soft">
                                {cat.itemCount} {cat.itemCount === 1 ? "pieza" : "piezas"} · Orden{" "}
                                {cat.position}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {confirming ? (
                              <>
                                <span className="text-xs text-ink-soft">¿Eliminar?</span>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDeleteCategory(cat)}
                                  className="inline-flex h-8 items-center rounded-lg bg-terracotta px-2.5 text-xs font-medium text-white transition-colors hover:bg-terracotta-dark disabled:opacity-50"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCatId(null)}
                                  className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs text-ink-soft hover:text-ink"
                                >
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleToggleCategoryVisible(cat)}
                                  className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink disabled:opacity-50"
                                >
                                  {cat.visible ? "Ocultar" : "Mostrar"}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setFeedback(null);
                                    setConfirmDeleteCatId(null);
                                    setEditingCategory(categoryToDraft(cat));
                                  }}
                                  className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-mist disabled:opacity-50"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || !canDelete}
                                  title={
                                    canDelete
                                      ? `Eliminar ${cat.name}`
                                      : "No se puede eliminar porque tiene piezas asociadas"
                                  }
                                  onClick={() => setConfirmDeleteCatId(cat.id)}
                                  aria-label={`Eliminar ${cat.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/15 bg-white text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <Icon name="trash" className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
