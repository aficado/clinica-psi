"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { MAX_UPLOAD_BYTES } from "@/lib/media-core";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui";

const ALLOWED_RE = /^image\/(jpeg|png|webp|gif)$/;

/**
 * Selector y subida directa de imagen en línea (reemplaza la biblioteca
 * separada `/admin/multimedia`). La persona sube su foto justo donde se usa
 * (portada, equipo, servicio o recurso) con vista previa y barra de progreso.
 */
export function InlineImageField({
  label,
  value,
  fallbackUrl,
  hint,
  onChange,
}: {
  label: string;
  value: string;
  fallbackUrl?: string;
  hint?: string;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = value || fallbackUrl || "";

  async function upload(file: File) {
    setError(null);
    if (!ALLOWED_RE.test(file.type || "")) {
      setError("Usa una imagen JPG, PNG, WEBP o GIF.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("La imagen supera los 5 MB. Elige una más ligera.");
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const url = await new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/media/upload");
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const body = JSON.parse(xhr.responseText) as { url?: string };
              if (body.url) resolve(body.url);
              else reject(new Error("Respuesta inválida al subir la imagen."));
            } catch {
              reject(new Error("No se pudo procesar la respuesta del servidor."));
            }
          } else {
            try {
              const body = JSON.parse(xhr.responseText) as { error?: string };
              reject(new Error(body.error ?? `Error ${xhr.status} al subir.`));
            } catch {
              reject(new Error(`Error ${xhr.status} al subir la imagen.`));
            }
          }
        };
        xhr.onerror = () => reject(new Error("Sin conexión al subir la imagen."));
        xhr.send(formData);
      });

      setProgress(100);
      onChange(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
    }
  }

  function onFileInput(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void upload(file);
    e.target.value = "";
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void upload(file);
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col gap-4 rounded-(--radius-card) border border-ink/15 bg-sand/40 p-4 transition-colors sm:flex-row sm:items-center",
          dragOver && "border-sage bg-sage/10",
        )}
      >
        <div className="h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-ink/10 bg-mist">
          {preview ? (
            <img src={preview} alt={label} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-ink-soft">
              Sin foto
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="btn inline-flex min-h-11 items-center gap-2 rounded-(--radius-btn) bg-sage px-4 py-2 text-sm font-semibold text-white hover:bg-sage-dark disabled:opacity-50"
            >
              <Icon name="download" className="h-4 w-4 rotate-180" />
              {uploading ? `Subiendo ${progress}%…` : value ? "Cambiar foto" : "Subir foto"}
            </button>
            {value && value !== fallbackUrl ? (
              <button
                type="button"
                disabled={uploading}
                onClick={() => onChange(fallbackUrl ?? "")}
                className="inline-flex min-h-11 items-center rounded-(--radius-btn) border border-ink/15 bg-white px-3.5 py-2 text-sm font-medium text-ink-soft hover:border-terracotta hover:text-terracotta-dark disabled:opacity-50"
              >
                Quitar foto
              </button>
            ) : null}
          </div>
          {uploading ? (
            <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-mist">
              <div
                className="h-full rounded-full bg-sage transition-all duration-200"
                style={{ width: `${progress}%` }}
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          ) : null}
          <p className="text-xs text-ink-soft">
            {hint ?? "Arrastra una foto aquí o elige un archivo (JPG, PNG o WEBP, máx. 5 MB)."}
          </p>
          {error ? (
            <p role="alert" className="text-xs font-semibold text-terracotta-dark">
              {error}
            </p>
          ) : null}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={onFileInput}
          className="hidden"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
