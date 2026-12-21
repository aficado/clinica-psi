"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminSaveProfileAction } from "@/lib/actions";
import type { SiteProfile } from "@/lib/profile";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { cn } from "@/lib/utils";

export function ProfileAdmin({ profile }: { profile: SiteProfile }) {
  const router = useRouter();
  const [form, setForm] = useState({
    brandName: profile.brandName,
    professionalName: profile.professionalName,
    professionalRole: profile.professionalRole,
    tagline: profile.tagline,
    heroTitle: profile.heroTitle,
    heroSubtitle: profile.heroSubtitle,
    heroImageUrl: profile.heroImageUrl,
    aboutBio: profile.aboutBio,
    aboutImageUrl: profile.aboutImageUrl,
    credentialsText: profile.credentials.join("\n"),
    whatsappNumber: profile.whatsappNumber,
    whatsappDisplay: profile.whatsappDisplay,
    contactEmail: profile.contactEmail,
    address: profile.address,
    city: profile.city,
    hoursText: profile.hoursText,
    mapQuery: profile.mapQuery,
    mapEmbedUrl: profile.mapEmbedUrl,
    instagramUrl: profile.instagramUrl,
    facebookUrl: profile.facebookUrl,
    directAccessSlug: profile.directAccessSlug,
    directAccessTitle: profile.directAccessTitle,
    directAccessSubtitle: profile.directAccessSubtitle,
  });
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const cleanedDirectSlug = form.directAccessSlug.trim().replace(/^\/+|\/+$/g, "");
  const slugHasUnsavedChange = cleanedDirectSlug !== profile.directAccessSlug;

  async function handleCopyDirectLink() {
    setCopyError(null);
    const slugToCopy = cleanedDirectSlug || profile.directAccessSlug;
    const url = `${window.location.origin}/${slugToCopy}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError("No se pudo copiar automáticamente. Selecciona y copia la ruta.");
    }
  }

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await adminSaveProfileAction({
        brandName: form.brandName,
        professionalName: form.professionalName,
        professionalRole: form.professionalRole,
        tagline: form.tagline,
        heroTitle: form.heroTitle,
        heroSubtitle: form.heroSubtitle,
        heroImageUrl: form.heroImageUrl,
        aboutBio: form.aboutBio,
        aboutImageUrl: form.aboutImageUrl,
        credentials: form.credentialsText
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean),
        whatsappNumber: form.whatsappNumber,
        whatsappDisplay: form.whatsappDisplay,
        contactEmail: form.contactEmail,
        address: form.address,
        city: form.city,
        hoursText: form.hoursText,
        mapQuery: form.mapQuery,
        mapEmbedUrl: form.mapEmbedUrl,
        instagramUrl: form.instagramUrl,
        facebookUrl: form.facebookUrl,
        directAccessSlug: form.directAccessSlug,
        directAccessTitle: form.directAccessTitle,
        directAccessSubtitle: form.directAccessSubtitle,
      });

      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
      } else {
        setFeedback({ kind: "ok", text: "Cambios guardados y reflejados en el sitio público." });
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: "No se pudieron guardar los cambios." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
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

      {/* Identidad */}
      <section className="space-y-4 rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-medium text-ink">Identidad</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-ink">Nombre de la marca</span>
            <input
              type="text"
              required
              value={form.brandName}
              onChange={(e) => set("brandName", e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-ink">Nombre del profesional</span>
            <input
              type="text"
              required
              value={form.professionalName}
              onChange={(e) => set("professionalName", e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="font-medium text-ink">Especialidad o rol</span>
          <input
            type="text"
            value={form.professionalRole}
            onChange={(e) => set("professionalRole", e.target.value)}
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-ink">Descripción corta (pie y metadatos)</span>
          <input
            type="text"
            value={form.tagline}
            onChange={(e) => set("tagline", e.target.value)}
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
          />
        </label>
      </section>

      {/* Portada */}
      <section className="space-y-4 rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-medium text-ink">Portada</h2>

        <label className="block text-sm">
          <span className="font-medium text-ink">Titular principal</span>
          <input
            type="text"
            required
            value={form.heroTitle}
            onChange={(e) => set("heroTitle", e.target.value)}
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-ink">Subtítulo</span>
          <textarea
            rows={3}
            value={form.heroSubtitle}
            onChange={(e) => set("heroSubtitle", e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink focus:border-sage focus:outline-none"
          />
        </label>

        <ImageUploadField
          id="profile-hero-img"
          label="Imagen de portada"
          hint="JPG, PNG o WebP (máx. 5 MB)"
          value={form.heroImageUrl}
          onChange={(url) => set("heroImageUrl", url)}
        />
      </section>

      {/* Acerca de */}
      <section className="space-y-4 rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-medium text-ink">Acerca de</h2>

        <label className="block text-sm">
          <span className="font-medium text-ink">Biografía</span>
          <textarea
            rows={4}
            value={form.aboutBio}
            onChange={(e) => set("aboutBio", e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink focus:border-sage focus:outline-none"
          />
        </label>

        <ImageUploadField
          id="profile-about-img"
          label="Fotografía del profesional"
          hint="JPG, PNG o WebP (máx. 5 MB)"
          value={form.aboutImageUrl}
          onChange={(url) => set("aboutImageUrl", url)}
        />

        <label className="block text-sm">
          <span className="font-medium text-ink">Credenciales y formación (una por línea)</span>
          <textarea
            rows={4}
            value={form.credentialsText}
            onChange={(e) => set("credentialsText", e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink focus:border-sage focus:outline-none"
          />
        </label>
      </section>

      {/* Contacto y ubicación */}
      <section className="space-y-4 rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-medium text-ink">Contacto y ubicación</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-ink">WhatsApp (solo dígitos, con lada)</span>
            <input
              type="text"
              inputMode="numeric"
              value={form.whatsappNumber}
              onChange={(e) => set("whatsappNumber", e.target.value)}
              placeholder="523121234567"
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-ink">WhatsApp visible al público</span>
            <input
              type="text"
              value={form.whatsappDisplay}
              onChange={(e) => set("whatsappDisplay", e.target.value)}
              placeholder="+52 312 123 4567"
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="font-medium text-ink">Correo de contacto público</span>
          <input
            type="email"
            value={form.contactEmail}
            onChange={(e) => set("contactEmail", e.target.value)}
            placeholder="hola@consultorio.com"
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-ink">Dirección</span>
            <input
              type="text"
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-ink">Ciudad</span>
            <input
              type="text"
              value={form.city}
              onChange={(e) => set("city", e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="font-medium text-ink">Texto de horario en el sitio</span>
          <input
            type="text"
            value={form.hoursText}
            onChange={(e) => set("hoursText", e.target.value)}
            placeholder="Lunes a viernes 9:00 a 19:00 · Sábados 9:00 a 13:00"
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-ink">Búsqueda de mapa</span>
            <input
              type="text"
              value={form.mapQuery}
              onChange={(e) => set("mapQuery", e.target.value)}
              placeholder="Colima, México"
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-ink">URL embebida de mapa (opcional)</span>
            <input
              type="url"
              value={form.mapEmbedUrl}
              onChange={(e) => set("mapEmbedUrl", e.target.value)}
              placeholder="https://www.google.com/maps/embed?..."
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
            />
            <span className="mt-1 block text-xs text-ink-soft">
              Solo dominios de Google Maps u OpenStreetMap.
            </span>
          </label>
        </div>
      </section>

      {/* Redes sociales */}
      <section className="space-y-4 rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-medium text-ink">Redes sociales</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-ink">Instagram (URL)</span>
            <input
              type="url"
              value={form.instagramUrl}
              onChange={(e) => set("instagramUrl", e.target.value)}
              placeholder="https://instagram.com/..."
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-ink">Facebook (URL)</span>
            <input
              type="url"
              value={form.facebookUrl}
              onChange={(e) => set("facebookUrl", e.target.value)}
              placeholder="https://facebook.com/..."
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Acceso directo oculto */}
      <section
        id="acceso-directo"
        className="space-y-4 rounded-xl border border-ink/10 bg-white p-5 sm:p-6"
      >
        <div className="space-y-1">
          <h2 className="font-display text-lg font-medium text-ink">
            Acceso directo oculto (para compartir por enlace)
          </h2>
          <p className="text-sm text-ink-soft">
            No aparece en el menú principal ni en buscadores. Comparte este enlace directo por WhatsApp.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="direct-access-slug" className="block text-sm font-medium text-ink">
            Ruta del enlace
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex h-10 min-w-0 flex-1 items-center overflow-hidden rounded-lg border border-ink/15 bg-white focus-within:border-sage">
              <span className="flex h-full shrink-0 items-center border-r border-ink/10 bg-sand/60 px-3 text-sm text-ink-soft">
                /
              </span>
              <input
                id="direct-access-slug"
                type="text"
                required
                value={form.directAccessSlug}
                onChange={(e) => set("directAccessSlug", e.target.value.replace(/^\/+/, ""))}
                placeholder="acceso"
                className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyDirectLink}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-ink/15 bg-white px-3.5 text-sm font-medium text-ink transition-colors hover:bg-mist"
              >
                {copied ? "Copiado" : "Copiar enlace"}
              </button>
              <a
                href={`/${profile.directAccessSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="no-underline inline-flex h-10 items-center justify-center rounded-lg border border-ink/15 bg-sand/50 px-3.5 text-sm font-medium text-ink transition-colors hover:bg-mist"
              >
                Abrir vista
              </a>
            </div>
          </div>

          {slugHasUnsavedChange ? (
            <p className="text-xs text-ink-soft">
              Guarda los cambios para activar <span className="font-medium text-ink">/{cleanedDirectSlug || "…"}</span>. El botón &quot;Abrir vista&quot; abre la ruta activa actual (/{profile.directAccessSlug}).
            </p>
          ) : null}
          {copyError ? (
            <p role="alert" className="text-xs text-terracotta-dark">
              {copyError}
            </p>
          ) : null}
        </div>

        <label className="block text-sm">
          <span className="font-medium text-ink">Título de la vista</span>
          <input
            type="text"
            value={form.directAccessTitle}
            onChange={(e) => set("directAccessTitle", e.target.value)}
            placeholder="Acceso directo"
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-ink">Subtítulo</span>
          <textarea
            rows={2}
            value={form.directAccessSubtitle}
            onChange={(e) => set("directAccessSubtitle", e.target.value)}
            placeholder="Encuentra en un solo lugar las citas, terapias, actividades gratuitas y contenido preventivo."
            className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink focus:border-sage focus:outline-none"
          />
        </label>
      </section>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-sage px-6 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
        >
          {saving ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}
