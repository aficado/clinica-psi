"use client";

import { useState } from "react";
import { serviceCategories } from "@/lib/data";
import type { Modality, ServiceInput, ServiceView } from "@/lib/content";
import { saveService } from "@/lib/content/actions";
import { slugify } from "@/lib/utils";
import { InlineImageField } from "../InlineImageField";
import { Chk, SaveBar, Sel, T, faqToText, parseFaq } from "./ui";

/**
 * Formulario visual de servicio (única fuente de verdad).
 * Permite subir foto directamente, definir precio opcional, duración,
 * modalidades, descripción y preguntas frecuentes.
 */
export function ServiceForm({
  initial,
  resourceOptions,
  onSaved,
  onCancel,
}: {
  initial: ServiceView | null;
  resourceOptions: { key: string; label: string }[];
  onSaved: (slug: string) => void;
  onCancel: () => void;
}) {
  const editing = initial !== null;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [f, setF] = useState({
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    category: initial?.category ?? serviceCategories[0].key,
    duration: String(initial?.duration ?? 50),
    price: initial?.price ?? "",
    image: initial?.image ?? "",
    description: initial?.description ?? "",
    presencial: (initial?.modalities ?? ["presencial", "enlinea"]).includes("presencial"),
    enlinea: (initial?.modalities ?? ["presencial", "enlinea"]).includes("enlinea"),
    forWho: initial?.forWho ?? "",
    whatToExpect: initial?.whatToExpect ?? "",
    faq: faqToText(initial?.faq ?? []),
    relatedResource: initial?.relatedResource ?? "",
    visible: initial ? initial.visible : true,
  });
  const set = (k: keyof typeof f, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));

  async function onSave() {
    setBusy(true);
    setMsg(null);
    const modalities: Modality[] = [];
    if (f.presencial) modalities.push("presencial");
    if (f.enlinea) modalities.push("enlinea");
    const input: ServiceInput = {
      slug: editing ? f.slug : slugify(f.slug || f.name),
      name: f.name,
      category: f.category,
      duration: Number(f.duration),
      buffer: initial?.buffer ?? 10,
      description: f.description,
      modalities,
      forWho: f.forWho,
      whatToExpect: f.whatToExpect,
      faq: parseFaq(f.faq),
      relatedResource: f.relatedResource || null,
      image: f.image || null,
      price: f.price,
      visible: f.visible,
    };
    const res = await saveService(input);
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: "err", text: res.error });
      return;
    }
    onSaved(input.slug);
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave();
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-semibold text-ink">
          {initial ? `Editar: ${initial.name}` : "Nuevo servicio"}
        </h3>
      </div>

      <InlineImageField
        label="Foto del servicio (opcional)"
        value={f.image}
        onChange={(url) => set("image", url)}
        hint="Aparece en la tarjeta del catálogo y en la ficha del servicio."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <T label="Nombre del servicio" value={f.name} onChange={(v) => set("name", v)} />
        <T
          label="Precio (opcional)"
          value={f.price}
          onChange={(v) => set("price", v)}
          placeholder="Ej. $850 MXN (déjalo vacío para ocultarlo)"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Sel label="Categoría" value={f.category} onChange={(v) => set("category", v)} options={serviceCategories} />
        <T label="Duración (minutos)" type="number" value={f.duration} onChange={(v) => set("duration", v)} />
        <T
          label="Enlace (slug)"
          value={f.slug}
          onChange={(v) => set("slug", v)}
          disabled={editing}
          hint={editing ? "No cambia tras crearse." : "Se crea solo del nombre."}
        />
      </div>

      <div className="flex flex-wrap gap-6 rounded-xl bg-sand/50 px-4 py-3">
        <Chk label="Presencial" checked={f.presencial} onChange={(v) => set("presencial", v)} />
        <Chk label="En línea" checked={f.enlinea} onChange={(v) => set("enlinea", v)} />
        <Chk
          label="Visible en el sitio"
          checked={f.visible}
          onChange={(v) => set("visible", v)}
        />
      </div>

      <T label="Descripción breve" area rows={3} value={f.description} onChange={(v) => set("description", v)} />

      <div className="grid gap-4 sm:grid-cols-2">
        <T label="¿Para quién es?" area rows={4} value={f.forWho} onChange={(v) => set("forWho", v)} />
        <T
          label="¿Qué puede esperar el paciente?"
          area
          rows={4}
          value={f.whatToExpect}
          onChange={(v) => set("whatToExpect", v)}
        />
      </div>

      <T
        label="Preguntas frecuentes (opcional)"
        area
        rows={4}
        value={f.faq}
        onChange={(v) => set("faq", v)}
        hint="Una por línea: «Pregunta | Respuesta»."
        placeholder={"¿Cuánto dura la sesión? | Aproximadamente 50 minutos."}
      />

      {resourceOptions.length > 0 ? (
        <Sel
          label="Recurso gratuito relacionado (opcional)"
          value={f.relatedResource}
          onChange={(v) => set("relatedResource", v)}
          options={[{ key: "", label: "— Ninguno —" }, ...resourceOptions]}
        />
      ) : null}

      <SaveBar
        busy={busy}
        msg={msg}
        saveLabel={editing ? "Guardar cambios" : "Crear servicio"}
        onSave={() => void onSave()}
        onCancel={onCancel}
      />
    </form>
  );
}
