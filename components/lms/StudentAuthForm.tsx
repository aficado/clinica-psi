"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { studentLoginAction, studentRegisterAction } from "@/lib/actions-lms";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Card, Icon } from "@/components/ui";

function sanitizeNextPath(raw?: string): string {
  if (!raw) return "/aula";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/aula";
  }
  return trimmed;
}

export function StudentAuthForm({
  mode,
  brandName,
  nextPath,
}: {
  mode: "login" | "register";
  brandName: string;
  nextPath?: string;
}) {
  const router = useRouter();
  const safeNext = sanitizeNextPath(nextPath);
  const querySuffix = safeNext !== "/aula" ? `?next=${encodeURIComponent(safeNext)}` : "";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    startTransition(async () => {
      try {
        if (mode === "login") {
          const res = await studentLoginAction(email.trim(), password);
          if (!res.ok) {
            setError(res.error);
            return;
          }
          router.push(safeNext);
          router.refresh();
          return;
        }

        const res = await studentRegisterAction({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        router.push(safeNext);
        router.refresh();
      } catch {
        setError("Ocurrió un error al procesar tu solicitud. Intenta de nuevo.");
      }
    });
  }

  const isLogin = mode === "login";

  return (
    <div className="flex min-h-screen flex-col bg-sand text-ink">
      <header className="border-b border-ink/10 bg-sand">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="no-underline flex min-w-0 items-center gap-2.5 text-ink transition-colors hover:text-sage"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
              <Icon name="leaf" className="h-4 w-4" />
            </span>
            <span className="truncate font-display text-lg font-medium tracking-tight">
              {brandName}
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/cursos"
              className="no-underline inline-flex min-h-10 items-center rounded-(--radius-btn) px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-mist/60 hover:text-ink"
            >
              Catálogo
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
        <div className="w-full max-w-md">
          <div className="mb-6">
            <p className="text-sm font-medium text-sage">Aula de alumnos</p>
            <h1 className="mt-1 font-display text-3xl font-medium leading-tight text-ink sm:text-4xl">
              {isLogin ? "Entrar a mis cursos" : "Crear cuenta de alumno"}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              {isLogin
                ? "Accede con tu correo y contraseña para retomar tus lecciones."
                : "Regístrate para solicitar inscripciones y guardar tu progreso."}
            </p>
          </div>

          <Card className="p-6 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin ? (
                <div>
                  <label htmlFor="auth-name" className="mb-1.5 block text-sm font-medium text-ink">
                    Nombre completo
                  </label>
                  <input
                    id="auth-name"
                    name="fullName"
                    type="text"
                    required
                    minLength={3}
                    maxLength={100}
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="María Fernanda López"
                    className="min-h-11 w-full rounded-(--radius-input) border border-ink/15 bg-sand/40 px-3 text-sm text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
                  />
                </div>
              ) : null}

              <div>
                <label htmlFor="auth-email" className="mb-1.5 block text-sm font-medium text-ink">
                  Correo electrónico
                </label>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  className="min-h-11 w-full rounded-(--radius-input) border border-ink/15 bg-sand/40 px-3 text-sm text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
                />
              </div>

              {!isLogin ? (
                <div>
                  <label htmlFor="auth-phone" className="mb-1.5 block text-sm font-medium text-ink">
                    Teléfono o WhatsApp <span className="font-normal text-ink-soft">(opcional)</span>
                  </label>
                  <input
                    id="auth-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={32}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="312 000 0000"
                    className="min-h-11 w-full rounded-(--radius-input) border border-ink/15 bg-sand/40 px-3 text-sm text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
                  />
                </div>
              ) : null}

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="auth-password" className="text-sm font-medium text-ink">
                    Contraseña
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="text-xs font-medium text-ink-soft transition-colors hover:text-sage"
                  >
                    {showPassword ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={isLogin ? 1 : 8}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isLogin ? "Tu contraseña" : "Mínimo 8 caracteres"}
                  className="min-h-11 w-full rounded-(--radius-input) border border-ink/15 bg-sand/40 px-3 text-sm text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-(--radius-input) border border-terracotta/40 bg-terracotta/10 px-3.5 py-2.5 text-sm text-ink"
                >
                  {error}
                </div>
              ) : null}

              <Button type="submit" variant="primary" disabled={isPending} className="w-full">
                {isPending
                  ? isLogin
                    ? "Ingresando..."
                    : "Creando cuenta..."
                  : isLogin
                    ? "Iniciar sesión"
                    : "Crear cuenta"}
              </Button>
            </form>

            <div className="mt-6 border-t border-ink/10 pt-5 text-center text-sm text-ink-soft">
              {isLogin ? (
                <>
                  ¿Aún no tienes cuenta?{" "}
                  <Link
                    href={`/aula/registro${querySuffix}`}
                    className="font-medium text-sage hover:text-sage-dark"
                  >
                    Crear cuenta
                  </Link>
                </>
              ) : (
                <>
                  ¿Ya tienes cuenta?{" "}
                  <Link
                    href={`/aula/login${querySuffix}`}
                    className="font-medium text-sage hover:text-sage-dark"
                  >
                    Iniciar sesión
                  </Link>
                </>
              )}
            </div>
          </Card>

          <div className="mt-6 flex items-center justify-center gap-5 text-xs text-ink-soft">
            <Link href="/" className="no-underline hover:text-sage">
              Volver al sitio principal
            </Link>
            <Link href="/cursos" className="no-underline hover:text-sage">
              Ver catálogo de cursos
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
