"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function ImageUploadField({
  label,
  value,
  onChange,
  hint,
  id,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  hint?: string;
  id?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Solo se permiten imágenes JPG, PNG o WebP.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "No se pudo subir la imagen.");
      } else {
        onChange(data.url);
      }
    } catch {
      setError("Error de red al subir la imagen.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}
        </label>
        {hint ? <span className="text-xs text-ink-soft">{hint}</span> : null}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-ink/10 bg-sand/40 p-3 sm:flex-row sm:items-center">
        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-white">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt={label}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-ink-soft">
              Sin imagen
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input
            id={id}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/images/..."
            className="h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
              tabIndex={-1}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className={cn(
                "inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-mist disabled:opacity-60",
              )}
            >
              {uploading ? "Subiendo…" : "Subir JPG, PNG o WebP"}
            </button>
            {value ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  onChange("");
                }}
                className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs text-ink-soft transition-colors hover:bg-mist hover:text-ink"
              >
                Quitar
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-xs text-terracotta-dark">
          {error}
        </p>
      ) : null}
    </div>
  );
}
