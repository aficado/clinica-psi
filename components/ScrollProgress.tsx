"use client";

import { useEffect, useRef } from "react";

/**
 * Línea sutil de progreso de lectura fija bajo el encabezado.
 * Optimizada al máximo: 0 re-renders de React y 0 lecturas de layout durante el scroll.
 * Actualiza únicamente `transform: scaleX(...)` en el compositor GPU.
 */
export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    let maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    let raf = 0;

    const recalc = () => {
      maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      draw();
    };

    const draw = () => {
      raf = 0;
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      bar.style.transform = `scale3d(${ratio}, 1, 1)`;
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };

    draw();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", recalc, { passive: true });

    // Recalcular una vez al terminar fuentes/pins iniciales
    const ro = new ResizeObserver(recalc);
    ro.observe(document.documentElement);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", recalc);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-16 z-40 h-[2px] bg-transparent sm:top-20"
    >
      <div
        ref={barRef}
        className="h-full origin-left bg-gradient-to-r from-sage via-terracotta to-sage will-change-transform"
        style={{ transform: "scale3d(0, 1, 1)" }}
      />
    </div>
  );
}
