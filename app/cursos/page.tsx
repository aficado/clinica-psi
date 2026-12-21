import type { Metadata } from "next";
import { getSiteProfile } from "@/lib/profile";
import { Button, Card, Container, Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  return {
    title: "Cursos gratuitos",
    description: `Espacio para los cursos gratuitos de ${profile.brandName}.`,
  };
}

export default async function CursosPage() {
  const profile = getSiteProfile();

  return (
    <Container className="py-12 sm:py-16">
      <div className="max-w-2xl border-b border-ink/10 pb-8">
        <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">
          Cursos gratuitos
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-soft sm:text-lg">
          Un espacio reservado para los cursos gratuitos de {profile.brandName}.
        </p>
      </div>

      <Card className="mt-10 flex max-w-2xl flex-col items-start p-8 sm:p-10">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-mist text-sage">
          <Icon name="leaf" className="h-5 w-5" />
        </span>
        <h2 className="mt-5 text-2xl font-medium leading-snug text-ink">
          Aún no hay cursos gratuitos publicados
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft sm:text-base">
          Por ahora este apartado está vacío. Cuando estén disponibles nuevos cursos gratuitos, aparecerán aquí.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button href="/actividades" variant="primary">
            Ver actividades gratuitas
          </Button>
          <Button href="/bienestar" variant="ghost">
            Explorar preventivo
          </Button>
        </div>
      </Card>
    </Container>
  );
}
