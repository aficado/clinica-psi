"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./ui";

export function ThemeToggle({
  className = "",
  label,
}: {
  className?: string;
  label?: string;
}) {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    setMounted(true);
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("rv_theme", next ? "dark" : "light");
    } catch {
      /* ignore */
    }
  }

  const text = dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={text}
      title={text}
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-3 text-ink transition-colors hover:border-sage hover:text-sage",
        className,
      )}
    >
      <Icon name={dark ? "sun" : "moon"} className="h-4 w-4" />
      {label ? <span className="text-sm font-medium">{label}</span> : null}
      {!mounted ? <span className="sr-only">Tema</span> : null}
    </button>
  );
}
