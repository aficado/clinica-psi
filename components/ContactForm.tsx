"use client";

import { useState, type FormEvent } from "react";
import { cleanDigits, waLink } from "@/lib/utils";
import { Button, Card, Icon } from "@/components/ui";

export function ContactForm({
  brandName,
  whatsappNumber,
  contactEmail,
}: {
  brandName: string;
  whatsappNumber: string;
  contactEmail: string;
}) {
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("Información sobre sesiones");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [prepared, setPrepared] = useState<{ channel: "whatsapp" | "email"; url: string } | null>(null);

  const hasWa = cleanDigits(whatsappNumber).length > 0;
  const hasEmail = contactEmail.trim().length > 0;

  function buildText() {
    const parts = [
      `Hola, soy ${name.trim()}.`,
      `Motivo: ${topic}.`,
      message.trim(),
    ].filter(Boolean);
    return parts.join("\n\n");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Escribe tu nombre para preparar el mensaje.");
      return;
    }
    if (message.trim().length < 10) {
      setError("Cuéntame brevemente en qué te puedo ayudar (mínimo 10 caracteres).");
      return;
    }

    const body = buildText();
    if (hasWa) {
      const url = waLink(whatsappNumber, body);
      setPrepared({ channel: "whatsapp", url });
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    if (hasEmail) {
      const subject = `${topic} · ${brandName}`;
      const url = `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setPrepared({ channel: "email", url });
      window.location.href = url;
      return;
    }
    setError("Por el momento no hay un canal directo configurado.");
  }

  if (!hasWa && !hasEmail) {
    return (
      <Card className="p-6">
        <p className="text-sm font-medium text-ink">Canales de contacto en configuración</p>
        <p className="mt-2 text-sm text-ink-soft">
          Mientras se actualiza el número de WhatsApp o correo electrónico, puedes revisar la agenda en línea si está habilitada.
        </p>
        <div className="mt-4">
          <Button href="/agendar" variant="primary">
            Ver agenda disponible
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 sm:p-8">
      <h2 className="text-2xl font-medium text-ink">Escríbeme un mensaje</h2>
      <p className="mt-2 text-sm text-ink-soft">
        {hasWa
          ? "Al enviar se abrirá WhatsApp con tu mensaje listo para que lo revises antes de mandarlo."
          : "Al enviar se abrirá tu aplicación de correo con tu mensaje listo para enviarlo."}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-ink">
            Nombre
          </label>
          <input
            id="contact-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tu nombre"
            className="min-h-11 w-full rounded-(--radius-input) border border-ink/20 bg-white px-3.5 text-sm text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="contact-topic" className="mb-1.5 block text-sm font-medium text-ink">
            Asunto
          </label>
          <select
            id="contact-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="min-h-11 w-full rounded-(--radius-input) border border-ink/20 bg-white px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
          >
            <option>Información sobre sesiones</option>
            <option>Dudas sobre horarios o modalidad</option>
            <option>Cambiar o cancelar una cita</option>
            <option>Otro motivo</option>
          </select>
        </div>

        <div>
          <label htmlFor="contact-message" className="mb-1.5 block text-sm font-medium text-ink">
            Mensaje
          </label>
          <textarea
            id="contact-message"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Escribe tu consulta de forma breve. No incluyas información clínica sensible."
            className="w-full rounded-(--radius-input) border border-ink/20 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
          />
        </div>

        {error ? (
          <p role="alert" className="rounded-(--radius-input) border border-terracotta/40 bg-terracotta/10 px-3.5 py-2.5 text-sm text-ink">
            {error}
          </p>
        ) : null}

        {prepared ? (
          <div className="rounded-(--radius-input) border border-sage/30 bg-mist/60 px-4 py-3 text-sm text-ink">
            <p className="font-medium">
              {prepared.channel === "whatsapp"
                ? "Mensaje listo para enviar por WhatsApp"
                : "Mensaje listo para enviar por correo"}
            </p>
            <p className="mt-1 text-ink-soft">
              Si no se abrió automáticamente, usa este enlace:{" "}
              <a
                href={prepared.url}
                target={prepared.channel === "whatsapp" ? "_blank" : undefined}
                rel={prepared.channel === "whatsapp" ? "noopener noreferrer" : undefined}
                className="font-medium text-sage hover:text-sage-dark"
              >
                Abrir {prepared.channel === "whatsapp" ? "WhatsApp" : "correo"}
              </a>
            </p>
          </div>
        ) : null}

        <div className="pt-1">
          <Button type="submit" variant="primary" className="w-full sm:w-auto">
            <Icon name={hasWa ? "whatsapp" : "mail"} className="h-4 w-4" />
            {hasWa ? "Preparar mensaje en WhatsApp" : "Preparar correo"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
