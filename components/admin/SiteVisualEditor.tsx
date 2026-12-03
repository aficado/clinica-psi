"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  THEME_PRESETS,
  buildPublicNav,
  type HomeTestimonial,
  type SiteSectionsConfig,
  type SiteVisualConfig,
} from "@/lib/site-visual-core";
import type { SiteSettings } from "@/lib/content";
import { saveSiteVisual } from "@/lib/content/actions";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui";
import { InlineImageField } from "./InlineImageField";
import { Sel, T } from "./content/ui";

type TabKey = "secciones" | "portada" | "nosotros" | "contacto";

const TABS: { key: TabKey; label: string }[] = [
  { key: "secciones", label: "Secciones" },
  { key: "portada", label: "Portada y colores" },
  { key: "nosotros", label: "Nosotros y testimonios" },
  { key: "contacto", label: "Contacto, mapa y redes" },
];

const SECTION_ITEMS: Array<{
  key: keyof SiteSectionsConfig;
  title: string;
  desc: string;
}> = [
  {
    key: "services",
    title: "Catálogo de servicios",
    desc: "Muestra tus servicios destacados en la portada y el enlace «Servicios» en el menú.",
  },
  {
    key: "about",
    title: "Sobre nosotros y equipo",
    desc: "Presentación de tu enfoque, fotografía y credenciales de la clínica.",
  },
  {
    key: "location",
    title: "Ubicación y mapa",
    desc: "Dirección, horario, botón a WhatsApp y mapa en la portada.",
  },
  {
    key: "booking",
    title: "Agenda en línea con calendario",
    desc: "Si se apaga, los botones «Agendar» envían directo a tu WhatsApp.",
  },
  {
    key: "testimonials",
    title: "Testimonios en portada",
    desc: "Muestra las reseñas que agregues en la pestaña «Nosotros y testimonios».",
  },
  {
    key: "gratis",
    title: "Zona gratuita (ejercicios y videos)",
    desc: "Sección opcional para compartir guías o videos gratuitos y habilitarla en el panel.",
  },
  {
    key: "aprende",
    title: "Blog educativo",
    desc: "Sección opcional de artículos preventivos; al encenderla aparece «Blog y Gratis» en el menú.",
  },
];

export function SiteVisualEditor({
  initialVisual,
  initialSettings,
  initialThemePrimary,
  initialTab = "secciones",
}: {
  initialVisual: SiteVisualConfig;
  initialSettings: SiteSettings;
  initialThemePrimary: string;
  initialTab?: string;
}) {
  const router = useRouter();
  const validTab = (TABS.some((t) => t.key === initialTab) ? initialTab : "secciones") as TabKey;
  const [tab, setTab] = useState<TabKey>(validTab);
  const [visual, setVisual] = useState<SiteVisualConfig>(initialVisual);
  const [eduText, setEduText] = useState(initialVisual.aboutEducation.join("\n"));
  const [socials, setSocials] = useState({
    instagram: initialSettings.instagram,
    facebook: initialSettings.facebook,
  });
  const [map, setMap] = useState({
    mapType: initialSettings.mapType as string,
    mapQuery: initialSettings.mapQuery,
    mapUrl: initialSettings.mapUrl,
  });
  const matchedPreset =
    THEME_PRESETS.find((p) => p.primary_color.toLowerCase() === initialThemePrimary.toLowerCase())?.id ??
    THEME_PRESETS[0].id;
  const [presetId, setPresetId] = useState<string>(matchedPreset);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const setField = <K extends keyof SiteVisualConfig>(key: K, val: SiteVisualConfig[K]) => {
    setVisual((v) => ({ ...v, [key]: val }));
    setFeedback(null);
  };

  const toggleSection = (key: keyof SiteSectionsConfig) => {
    setVisual((v) => ({
      ...v,
      sections: { ...v.sections, [key]: !v.sections[key] },
    }));
    setFeedback(null);
  };

  const addTestimonial = () => {
    const item: HomeTestimonial = {
      id: `t-${Date.now()}`,
      name: "",
      context: "",
      text: "",
    };
    setVisual((v) => ({ ...v, testimonials: [...v.testimonials, item] }));
  };

  const updateTestimonial = (idx: number, patch: Partial<HomeTestimonial>) => {
    setVisual((v) => ({
      ...v,
      testimonials: v.testimonials.map((t, i) => (i === idx ? { ...t, ...patch } : t)),
    }));
  };

  const removeTestimonial = (idx: number) => {
    setVisual((v) => ({
      ...v,
      testimonials: v.testimonials.filter((_, i) => i !== idx),
    }));
  };

  async function onSave() {
    setBusy(true);
    setFeedback(null);
    const payload: SiteVisualConfig = {
      ...visual,
      aboutEducation: eduText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    };
    try {
      const res = await saveSiteVisual({
        visual: payload,
        socials,
        map,
        themePresetId: presetId,
      });
      if (!res.ok) {
        setFeedback({ kind: "err", text: res.error });
      } else {
        setFeedback({
          kind: "ok",
          text: "Cambios guardados. Tu sitio público ya muestra la nueva configuración.",
        });
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "err", text: "No se pudieron guardar los cambios. Intenta de nuevo." });
    } finally {
      setBusy(false);
    }
  }

  const previewNav = buildPublicNav(visual);
  const activePreset = THEME_PRESETS.find((p) => p.id === presetId) ?? THEME_PRESETS[0];

  return (
    <div className="space-y-6">
      {/* Barra superior de guardado */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-ink/10 bg-white px-5 py-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Secciones de Mi sitio">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "min-h-11 rounded-(--radius-btn) px-4 py-2 text-sm font-semibold transition-colors",
                tab === t.key
                  ? "bg-sage text-white"
                  : "bg-mist/50 text-ink-soft hover:bg-mist hover:text-ink",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/"
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-(--radius-btn) border border-ink/15 bg-white px-4 py-2 text-sm font-semibold text-ink-soft no-underline hover:border-sage hover:text-sage"
          >
            Ver sitio
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onSave()}
            className="btn inline-flex min-h-11 items-center gap-2 rounded-(--radius-btn) bg-terracotta px-5 py-2 text-sm font-semibold text-ink hover:bg-terracotta-dark disabled:opacity-50"
          >
            <Icon name="check" className="h-4 w-4" />
            {busy ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </div>

      {feedback ? (
        <div
          role={feedback.kind === "err" ? "alert" : "status"}
          className={cn(
            "rounded-(--radius-btn) px-4 py-3 text-sm font-semibold",
            feedback.kind === "ok"
              ? "border border-sage/30 bg-sage/10 text-sage-dark"
              : "border border-terracotta/40 bg-terracotta/10 text-terracotta-dark",
          )}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* ================= Pestaña 1: Secciones ================= */}
      {tab === "secciones" ? (
        <div className="grid gap-6 lg:grid-cols-[1.35fr_0.9fr]">
          <section className="space-y-3 rounded-(--radius-card) border border-ink/10 bg-white p-6">
            <div>
              <h2 className="text-xl font-semibold text-ink">Qué se muestra en tu página</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Enciende solo las secciones que necesitas hoy. El menú superior se ajusta solo.
              </p>
            </div>
            <div className="divide-y divide-ink/10 pt-2">
              {SECTION_ITEMS.map((item) => {
                const on = visual.sections[item.key];
                return (
                  <div key={item.key} className="flex items-center justify-between gap-4 py-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{item.title}</p>
                      <p className="mt-0.5 text-sm text-ink-soft">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`${on ? "Ocultar" : "Mostrar"} ${item.title}`}
                      onClick={() => toggleSection(item.key)}
                      className={cn(
                        "relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 transition-colors",
                        on ? "border-sage bg-sage" : "border-ink/20 bg-mist",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
                          on ? "translate-x-7" : "translate-x-1",
                        )}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Vista previa en miniatura de la estructura */}
          <aside className="rounded-(--radius-card) border border-ink/10 bg-white p-6">
            <h2 className="text-lg font-semibold text-ink">Vista previa de estructura</h2>
            <p className="mt-1 text-xs text-ink-soft">
              Así se organizará el menú y la portada al guardar.
            </p>

            <div
              className="mt-4 overflow-hidden rounded-xl border border-ink/15"
              style={{ backgroundColor: activePreset.background_color }}
            >
              {/* Barra superior simulada */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 bg-white/80 px-3 py-2.5 text-[11px]">
                <span className="font-display font-semibold" style={{ color: activePreset.text_color }}>
                  {visual.clinicName}
                </span>
                <div className="flex flex-wrap items-center gap-2 text-ink-soft">
                  {previewNav.map((n) => (
                    <span key={n.id}>{n.label}</span>
                  ))}
                  <span
                    className="rounded px-2 py-0.5 font-semibold text-white"
                    style={{ backgroundColor: activePreset.accent_color }}
                  >
                    {visual.sections.booking ? "Agendar" : "WhatsApp"}
                  </span>
                </div>
              </div>

              {/* Bloques de portada */}
              <div className="space-y-2 p-3 text-xs">
                <div
                  className="rounded-lg p-3"
                  style={{ backgroundColor: activePreset.primary_color, color: "#ffffff" }}
                >
                  <p className="font-semibold">Portada principal</p>
                  <p className="mt-0.5 line-clamp-1 opacity-85">{visual.heroTitle}</p>
                </div>
                {visual.sections.services ? (
                  <PreviewBlock label="Servicios destacados" />
                ) : null}
                {visual.sections.about ? (
                  <PreviewBlock label={`Sobre nosotros · ${visual.aboutName || "Equipo"}`} />
                ) : null}
                {visual.sections.gratis ? (
                  <PreviewBlock label="Zona gratuita" />
                ) : null}
                {visual.sections.aprende ? (
                  <PreviewBlock label="Artículos del blog" />
                ) : null}
                {visual.sections.testimonials ? (
                  <PreviewBlock
                    label={`Testimonios (${visual.testimonials.length})`}
                  />
                ) : null}
                {visual.sections.location ? (
                  <PreviewBlock label="Ubicación y mapa" />
                ) : null}
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {/* ================= Pestaña 2: Portada y colores ================= */}
      {tab === "portada" ? (
        <div className="space-y-6">
          <section className="space-y-5 rounded-(--radius-card) border border-ink/10 bg-white p-6">
            <div>
              <h2 className="text-xl font-semibold text-ink">Identidad y portada</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Lo primero que ven tus pacientes al abrir la página.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <T
                label="Nombre corto de la clínica"
                value={visual.clinicName}
                onChange={(v) => setField("clinicName", v)}
                hint="Aparece en el encabezado y pie de página."
              />
              <T
                label="Nombre completo"
                value={visual.clinicFullName}
                onChange={(v) => setField("clinicFullName", v)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <T
                label="Etiqueta superior de portada (opcional)"
                value={visual.heroBadge}
                onChange={(v) => setField("heroBadge", v)}
                placeholder="Clínica de bienestar integral"
              />
              <T
                label="Texto del botón principal"
                value={visual.heroCtaLabel}
                onChange={(v) => setField("heroCtaLabel", v)}
                placeholder="Agendar una cita"
              />
            </div>
            <T
              label="Título principal de portada"
              value={visual.heroTitle}
              onChange={(v) => setField("heroTitle", v)}
            />
            <T
              label="Subtítulo de portada"
              area
              rows={2}
              value={visual.heroSubtitle}
              onChange={(v) => {
                setField("heroSubtitle", v);
                setField("tagline", v);
              }}
            />
            <InlineImageField
              label="Foto de portada"
              value={visual.heroImageUrl}
              fallbackUrl="/images/hero.svg"
              onChange={(url) => setField("heroImageUrl", url)}
              hint="Usa una foto horizontal luminosa de tu consultorio o espacio (JPG/PNG/WEBP, máx. 5 MB)."
            />
          </section>

          <section className="space-y-4 rounded-(--radius-card) border border-ink/10 bg-white p-6">
            <div>
              <h2 className="text-xl font-semibold text-ink">Paleta de colores</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Combinaciones curadas y verificadas para lectura cómoda (contraste AA).
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {THEME_PRESETS.map((p) => {
                const selected = presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setPresetId(p.id);
                      setFeedback(null);
                    }}
                    className={cn(
                      "flex flex-col gap-3 rounded-(--radius-card) border-2 p-4 text-left transition-colors",
                      selected
                        ? "border-sage bg-mist/40"
                        : "border-ink/10 bg-white hover:border-sage/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{p.name}</span>
                      {selected ? (
                        <span className="rounded-full bg-sage px-2.5 py-0.5 text-xs font-semibold text-white">
                          Activa
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-ink-soft">{p.description}</p>
                    <div className="flex items-center gap-2">
                      {[p.primary_color, p.accent_color, p.background_color, p.text_color].map((hex) => (
                        <span
                          key={hex}
                          className="h-7 w-7 rounded-full border border-ink/15"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}

      {/* ================= Pestaña 3: Nosotros y testimonios ================= */}
      {tab === "nosotros" ? (
        <div className="space-y-6">
          <section className="space-y-4 rounded-(--radius-card) border border-ink/10 bg-white p-6">
            <div>
              <h2 className="text-xl font-semibold text-ink">Presentación del equipo / profesional</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Se muestra en la portada y en la página «Nosotros».
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <T
                label="Título del bloque"
                value={visual.aboutTitle}
                onChange={(v) => setField("aboutTitle", v)}
              />
              <T
                label="Nombre del especialista o clínica"
                value={visual.aboutName}
                onChange={(v) => setField("aboutName", v)}
              />
            </div>
            <T
              label="Especialidad o rol"
              value={visual.aboutRole}
              onChange={(v) => setField("aboutRole", v)}
            />
            <T
              label="Presentación / biografía"
              area
              rows={4}
              value={visual.aboutBio}
              onChange={(v) => setField("aboutBio", v)}
            />
            <T
              label="Formación y credenciales"
              area
              rows={4}
              value={eduText}
              onChange={(v) => {
                setEduText(v);
                setFeedback(null);
              }}
              hint="Una credencial por línea (ej. Licenciatura en Psicología · Cédula profesional)."
            />
            <InlineImageField
              label="Foto del especialista o equipo"
              value={visual.aboutImageUrl}
              fallbackUrl="/images/avatar.svg"
              onChange={(url) => setField("aboutImageUrl", url)}
            />
          </section>

          <section className="space-y-4 rounded-(--radius-card) border border-ink/10 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-ink">Testimonios en portada</h2>
                <p className="mt-1 text-sm text-ink-soft">
                  Agrega solo comentarios con permiso de tus pacientes.{" "}
                  {visual.sections.testimonials
                    ? "La sección está encendida."
                    : "La sección está apagada (enciéndela en «Secciones» cuando los tengas listos)."}
                </p>
              </div>
              <button
                type="button"
                onClick={addTestimonial}
                className="inline-flex min-h-11 items-center rounded-(--radius-btn) border border-sage/40 bg-white px-4 py-2 text-sm font-semibold text-sage hover:border-sage hover:bg-sage/10"
              >
                + Añadir testimonio
              </button>
            </div>

            {visual.testimonials.length === 0 ? (
              <p className="rounded-xl bg-mist/40 px-4 py-4 text-sm text-ink-soft">
                Aún no has agregado testimonios. Cuando tengas reseñas reales con permiso, añádelas aquí.
              </p>
            ) : (
              <div className="space-y-4">
                {visual.testimonials.map((t, idx) => (
                  <div
                    key={t.id}
                    className="space-y-3 rounded-xl border border-ink/10 bg-sand/30 p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <T
                        label="Nombre o iniciales"
                        value={t.name}
                        onChange={(v) => updateTestimonial(idx, { name: v })}
                        placeholder="Ej. María G."
                      />
                      <T
                        label="Servicio o contexto"
                        value={t.context}
                        onChange={(v) => updateTestimonial(idx, { context: v })}
                        placeholder="Ej. Terapia individual"
                      />
                    </div>
                    <T
                      label="Comentario"
                      area
                      rows={2}
                      value={t.text}
                      onChange={(v) => updateTestimonial(idx, { text: v })}
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeTestimonial(idx)}
                        className="inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold text-terracotta-dark hover:bg-terracotta/10"
                      >
                        Quitar testimonio
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* ================= Pestaña 4: Contacto, mapa y redes ================= */}
      {tab === "contacto" ? (
        <div className="space-y-6">
          <section className="space-y-4 rounded-(--radius-card) border border-ink/10 bg-white p-6">
            <div>
              <h2 className="text-xl font-semibold text-ink">Datos de contacto</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Se actualizan automáticamente en el pie de página, el botón flotante de WhatsApp y Contacto.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <T
                label="Teléfono / WhatsApp visible"
                value={visual.whatsappDisplay}
                onChange={(v) => setField("whatsappDisplay", v)}
                placeholder="+52 55 1234 5678"
              />
              <T
                label="Número de WhatsApp (solo dígitos con lada)"
                value={visual.whatsappNumber}
                onChange={(v) => setField("whatsappNumber", v)}
                placeholder="5215512345678"
                hint="Usado en los botones directos de WhatsApp."
              />
              <T
                label="Correo de contacto"
                type="email"
                value={visual.email}
                onChange={(v) => setField("email", v)}
                placeholder="hola@tuclinica.mx"
              />
              <T
                label="Ciudad"
                value={visual.city}
                onChange={(v) => setField("city", v)}
                placeholder="Ciudad de México"
              />
            </div>
            <T
              label="Dirección"
              value={visual.address}
              onChange={(v) => setField("address", v)}
              placeholder="Av. Ejemplo 123, Col. Centro"
            />
            <T
              label="Horario visible de atención"
              value={visual.hours}
              onChange={(v) => setField("hours", v)}
              placeholder="Lunes a viernes 9:00–19:00 · Sábados 10:00–14:00"
            />
          </section>

          <section className="space-y-4 rounded-(--radius-card) border border-ink/10 bg-white p-6">
            <h2 className="text-xl font-semibold text-ink">Mapa y redes sociales</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Sel
                label="Tipo de mapa"
                value={map.mapType}
                onChange={(v) => setMap((m) => ({ ...m, mapType: v }))}
                options={[
                  { key: "", label: "Mapa automático con la dirección de la clínica" },
                  { key: "embed", label: "Google Maps (buscar lugar exacto)" },
                  { key: "iframe", label: "Iframe personalizado (URL embed)" },
                  { key: "link", label: "Solo botón «Cómo llegar»" },
                ]}
              />
              {map.mapType === "embed" ? (
                <T
                  label="Lugar o dirección en Google Maps"
                  value={map.mapQuery}
                  onChange={(v) => setMap((m) => ({ ...m, mapQuery: v }))}
                  placeholder="Consultorio Raíz Viva, CDMX"
                />
              ) : null}
              {map.mapType === "iframe" || map.mapType === "link" ? (
                <T
                  label="URL del mapa"
                  value={map.mapUrl}
                  onChange={(v) => setMap((m) => ({ ...m, mapUrl: v }))}
                  placeholder="https://…"
                />
              ) : null}
            </div>
            <div className="grid gap-4 border-t border-ink/10 pt-4 sm:grid-cols-2">
              <T
                label="Instagram (opcional)"
                value={socials.instagram}
                onChange={(v) => setSocials((s) => ({ ...s, instagram: v }))}
                placeholder="https://instagram.com/tuclinica"
              />
              <T
                label="Facebook (opcional)"
                value={socials.facebook}
                onChange={(v) => setSocials((s) => ({ ...s, facebook: v }))}
                placeholder="https://facebook.com/tuclinica"
              />
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function PreviewBlock({ label }: { label: string }) {
  return (
    <div className="rounded-lg border border-ink/10 bg-white/90 px-3 py-2 font-medium text-ink">
      {label}
    </div>
  );
}
