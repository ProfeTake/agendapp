import { NextRequest, NextResponse } from "next/server";
import { getAppointmentsBetween, getServices, getStaff, getTenantBySlug } from "@/lib/db";
import { availableSlots } from "@/lib/slots";

// GET /api/tenants/{slug}/availability?date=YYYY-MM-DD&serviceId=...
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const date = req.nextUrl.searchParams.get("date");
  const serviceId = req.nextUrl.searchParams.get("serviceId");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !serviceId) {
    return NextResponse.json(
      { error: "Parámetros requeridos: date (YYYY-MM-DD) y serviceId" },
      { status: 400 }
    );
  }

  const tenant = await getTenantBySlug(slug);
  if (!tenant) return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });

  const [services, staff] = await Promise.all([getServices(tenant.id), getStaff(tenant.id)]);
  const service = services.find((s) => s.id === serviceId);
  if (!service) return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });

  const dayStart = new Date(`${date}T00:00:00`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600_000);
  const appointments = await getAppointmentsBetween(
    tenant.id,
    dayStart.toISOString(),
    dayEnd.toISOString()
  );

  const slots = availableSlots(
    date,
    service.durationMin,
    staff.map((s) => s.id),
    appointments
  );

  return NextResponse.json({ date, serviceId, slots });
}
