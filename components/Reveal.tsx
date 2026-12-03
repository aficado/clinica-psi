"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type RevealVariant = "up" | "card" | "image" | "left" | "right";

const VARIANT_CLASS: Record<RevealVariant, string> = {
  up: "",
  card: "reveal-card",
  image: "reveal-image",
  left: "reveal-left",
  right: "reveal-right",
};

/**
 * Revelado suave al hacer scroll con red de seguridad (rAF + chequeo a 1.1 s)
 * para garantizar que ningún elemento quede oculto incluso con scroll rápido.
 */
export function Reveal({
  children,
  delay = 0,
  variant = "up",
  className,
}: {
  children: ReactNode;
  delay?: number;
  variant?: RevealVariant;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    if (!("IntersectionObserver" in window)) {
      setShown(true);
      return;
    }
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (el.getBoundingClientRect().top < window.innerHeight * 0.98) {
          setShown(true);
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const t = window.setTimeout(() => {
      if (el.getBoundingClientRect().top < window.innerHeight * 1.05) {
        setShown(true);
      }
    }, 1100);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.05 },
    );
    io.observe(el);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(t);
      io.disconnect();
    };
  }, [shown]);

  return (
    <div
      ref={ref}
      className={cn("reveal", VARIANT_CLASS[variant], shown && "reveal-in", className)}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}
