import { Button, Card, Container } from "@/components/ui";

export default function NotFound() {
  return (
    <section className="py-16 sm:py-24">
      <Container>
        <Card className="mx-auto max-w-lg p-8 text-center sm:p-10">
          <p className="text-sm font-medium text-sage tabular-nums">Error 404</p>
          <h1 className="mt-2 text-3xl font-medium leading-tight text-ink sm:text-4xl">
            Página no encontrada
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft sm:text-base">
            La dirección que intentaste abrir no existe o fue movida. Puedes volver al inicio o
            explorar los servicios disponibles.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button href="/" variant="primary">
              Volver al inicio
            </Button>
            <Button href="/servicios" variant="ghost">
              Ver servicios
            </Button>
          </div>
        </Card>
      </Container>
    </section>
  );
}
