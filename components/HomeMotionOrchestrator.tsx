"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Orquestador ligero GSAP para la portada:
 * - Configura `ignoreMobileResize: true` para evitar saltos en móvil.
 * - Coreografía de entrada de portada solo con GPU (`transform` + `opacity`).
 * - Revelados suaves al entrar al viewport (`[data-gsap-reveal]`) con `once: true`.
 * - Botones magnéticos ligeros solo en puntero fino (escritorio).
 */
export function HomeMotionOrchestrator({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    ScrollTrigger.config({ ignoreMobileResize: true });

    const cleanups: Array<() => void> = [];

    const ctx = gsap.context(() => {
      // 1. Entrada de portada ligera (solo transform + opacity en GPU)
      const heroTl = gsap.timeline({ defaults: { ease: "expo.out", force3D: true } });

      const heroWords = root.querySelectorAll("[data-hero-word]");
      const heroFades = root.querySelectorAll("[data-hero-fade]");
      const heroFrame = root.querySelector("[data-hero-frame]");
      const heroImg = root.querySelector("[data-hero-img]");
      const heroFloat = root.querySelector("[data-hero-float]");

      if (heroFades.length > 0) {
        heroTl.fromTo(
          heroFades[0],
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, duration: 0.55 },
          0.04,
        );
      }

      if (heroWords.length > 0) {
        heroTl.fromTo(
          heroWords,
          { yPercent: 110, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.78, stagger: 0.038 },
          0.08,
        );
      }

      if (heroFades.length > 1) {
        heroTl.fromTo(
          Array.from(heroFades).slice(1),
          { autoAlpha: 0, y: 16 },
          { autoAlpha: 1, y: 0, duration: 0.65, stagger: 0.08 },
          0.25,
        );
      }

      if (heroFrame) {
        heroTl.fromTo(
          heroFrame,
          { autoAlpha: 0, y: 20, scale: 0.97 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.85 },
          0.18,
        );
      }

      if (heroImg) {
        heroTl.fromTo(
          heroImg,
          { scale: 1.06 },
          { scale: 1, duration: 1.1, ease: "power3.out" },
          0.18,
        );
      }

      if (heroFloat) {
        heroTl.fromTo(
          heroFloat,
          { autoAlpha: 0, y: 16 },
          { autoAlpha: 1, y: 0, duration: 0.65, ease: "power3.out" },
          0.42,
        );
      }

      // 2. Revelados limpios al entrar al viewport (sin scrub pesado)
      root.querySelectorAll<HTMLElement>("[data-gsap-reveal]").forEach((el) => {
        const dir = el.dataset.gsapReveal;
        const fromVars: gsap.TweenVars =
          dir === "left"
            ? { autoAlpha: 0, x: -24 }
            : dir === "right"
              ? { autoAlpha: 0, x: 24 }
              : dir === "scale"
                ? { autoAlpha: 0, y: 22, scale: 0.97 }
                : { autoAlpha: 0, y: 22 };

        gsap.fromTo(el, fromVars, {
          autoAlpha: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.7,
          ease: "power3.out",
          force3D: true,
          clearProps: "transform",
          scrollTrigger: {
            trigger: el,
            start: "top 88%",
            once: true,
          },
        });
      });

      // 3. Botones magnéticos suaves solo en escritorio con ratón
      if (window.matchMedia("(pointer: fine)").matches) {
        root.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((btn) => {
          const xTo = gsap.quickTo(btn, "x", { duration: 0.35, ease: "power3.out" });
          const yTo = gsap.quickTo(btn, "y", { duration: 0.35, ease: "power3.out" });

          const onMove = (e: MouseEvent) => {
            const rect = btn.getBoundingClientRect();
            const relX = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
            const relY = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
            xTo(Math.max(-5, Math.min(5, relX * 5)));
            yTo(Math.max(-3, Math.min(3, relY * 3)));
          };

          const onLeave = () => {
            xTo(0);
            yTo(0);
          };

          btn.addEventListener("mousemove", onMove, { passive: true });
          btn.addEventListener("mouseleave", onLeave, { passive: true });
          cleanups.push(() => {
            btn.removeEventListener("mousemove", onMove);
            btn.removeEventListener("mouseleave", onLeave);
          });
        });
      }
    }, root);

    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        ScrollTrigger.refresh();
      });
    }

    return () => {
      for (const fn of cleanups) fn();
      ctx.revert();
    };
  }, []);

  return <div ref={rootRef}>{children}</div>;
}
