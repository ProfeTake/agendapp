import { notFound } from "next/navigation";
import { getServices, getTenantBySlug } from "@/lib/db";
import BookingFlow from "@/components/BookingFlow";

// Paso 1 (TDD §1.1): landing minimalista renderizada en el servidor (SSR)
// con logo, nombre del local y catálogo de servicios.
export default async function TenantPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant) notFound();
  const services = await getServices(tenant.id);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-10 pt-8">
      <header className="mb-6 flex items-center gap-3">
        <div
          aria-hidden
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-card text-xl font-bold text-accent"
        >
          {tenant.name.charAt(0)}
        </div>
        <div>
          <h1 className="text-xl font-bold">{tenant.name}</h1>
          <p className="text-sm text-neutral-400">Reserva tu hora en segundos</p>
        </div>
      </header>
      <BookingFlow tenant={tenant} services={services} />
    </main>
  );
}
