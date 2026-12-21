"use client";

import { useState } from "react";
import { Icon } from "@/components/ui";

export function RegistroExport({
  defaultFrom,
  defaultTo,
  timeZone,
}: {
  defaultFrom: string;
  defaultTo: string;
  timeZone: string;
}) {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);

  const query = new URLSearchParams({ from, to }).toString();
  const mdHref = `/api/audit/export?${query}&format=md`;
  const txtHref = `/api/audit/export?${query}&format=txt`;

  return (
    <section className="max-w-xl rounded-xl border border-ink/10 bg-white p-5 sm:p-6 space-y-5">
      <div className="space-y-1">
        <h2 className="font-display text-lg font-medium text-ink">Exportar por rango de fechas</h2>
        <p className="text-xs text-ink-soft">
          Los archivos se generan bajo demanda en formato Markdown o texto plano ({timeZone}).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-ink">Desde</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-ink">Hasta</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        <a
          href={mdHref}
          download
          className="no-underline inline-flex h-10 items-center gap-2 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
        >
          <Icon name="download" className="h-4 w-4" />
          Descargar .md
        </a>

        <a
          href={txtHref}
          download
          className="no-underline inline-flex h-10 items-center gap-2 rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-mist"
        >
          <Icon name="download" className="h-4 w-4" />
          Descargar .txt
        </a>
      </div>
    </section>
  );
}
