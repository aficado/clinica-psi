import { Icon } from "@/components/ui";
import { cn } from "@/lib/utils";

const DISCLAIMER_TEXT = {
  contenido:
    "Los videos de actividades y la información preventiva tienen fines exclusivamente educativos y de bienestar general. No sustituyen valoración, diagnóstico ni tratamiento médico o psicológico individual.",
  curso:
    "Los cursos, videos y materiales educativos de esta plataforma tienen fines exclusivamente informativos y formativos; no sustituyen valoración, diagnóstico ni tratamiento médico o psicológico individual.",
} as const;

export function MedicalDisclaimer({
  className,
  context = "contenido",
}: {
  className?: string;
  context?: "contenido" | "curso";
}) {
  return (
    <aside
      aria-label="Aviso informativo"
      className={cn(
        "rounded-(--radius-card) border border-ink/10 bg-mist/50 p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Icon name="shield" className="mt-0.5 h-4 w-4 text-sage" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-ink">Aviso informativo</p>
          <p className="text-xs leading-relaxed text-ink-soft sm:text-sm">
            {DISCLAIMER_TEXT[context]}
          </p>
        </div>
      </div>
    </aside>
  );
}
