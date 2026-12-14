import { AiProviderSchema } from "@lib/schemas";
import { ProviderCheck } from "./provider-check";

// Temporary (Fase 1): checks that each provider accepts calls straight from the browser. Delete it after the test.
export default function AiCheckPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Prueba de IA desde el navegador</h1>
      <p className="mt-2 max-w-prose text-muted-foreground">
        Cada tarjeta hace una llamada real con tu key, un CV y una oferta de ejemplo, y pide la
        respuesta con el esquema del análisis. Muestra la respuesta y los tokens, o el error exacto.
      </p>
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {AiProviderSchema.options.map((provider) => (
          <ProviderCheck key={provider} provider={provider} />
        ))}
      </div>
    </main>
  );
}
