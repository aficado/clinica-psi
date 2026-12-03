"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { signIn } from "@/lib/admin/actions";
import { setStoredSession } from "@/lib/admin/storage";
import { Icon } from "@/components/ui";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await signIn(email, password);
      if (res.error) {
        setError(res.error);
      } else if (res.profile) {
        setStoredSession(res.profile);
        window.location.href = "/admin";
      }
    } catch {
      setError("No se pudo iniciar sesión. Verifica tus datos.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-sand px-4 py-10">
      <div className="mx-auto w-full max-w-sm">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-sage no-underline hover:text-sage-dark"
        >
          <Icon name="arrow" className="h-4 w-4 rotate-180" />
          Volver al sitio
        </Link>

        <div className="mt-4 rounded-(--radius-card) border border-ink/10 bg-white px-6 py-8 shadow-[0_8px_24px_rgba(31,42,39,0.06)]">
          <div className="mb-6 flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sage text-white">
                <Icon name="leaf" className="h-4 w-4" />
              </span>
              <span className="font-display text-lg font-semibold text-ink">Panel de control</span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold text-ink">Iniciar sesión</h1>
            <p className="text-sm text-ink-soft">
              Entra para editar el sitio, los servicios y la agenda.
            </p>
          </div>

          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-ink">Correo</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@raizviva.mx"
                className="h-12 rounded-(--radius-input) border border-ink/15 bg-white px-3.5 text-ink outline-none focus:border-sage focus:ring-2 focus:ring-sage/25"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-ink">Contraseña</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-12 rounded-(--radius-input) border border-ink/15 bg-white px-3.5 text-ink outline-none focus:border-sage focus:ring-2 focus:ring-sage/25"
              />
            </label>

            {error ? (
              <div
                role="alert"
                className="rounded-(--radius-input) bg-terracotta/15 px-3.5 py-2.5 text-sm font-medium text-terracotta-dark"
              >
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="btn mt-1 flex h-12 items-center justify-center rounded-(--radius-btn) bg-sage px-4 font-semibold text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
            >
              {loading ? "Entrando…" : "Entrar al panel"}
            </button>
          </form>
        </div>

        <div className="mt-4 rounded-(--radius-input) border border-ink/10 bg-white/80 px-4 py-3 text-xs text-ink-soft">
          <p className="font-semibold text-ink">Accesos de prueba:</p>
          <ul className="mt-1.5 space-y-1 font-mono">
            <li>admin@raizviva.mx · demo123 (Control total)</li>
            <li>terapista@raizviva.mx · demo123 (Servicios y agenda)</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
