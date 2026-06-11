import { NextRequest, NextResponse } from "next/server";
import {
  createAppointment,
  getAppointmentsBetween,
  getServices,
  getStaff,
  getTenantBySlug,
} from "@/lib/db";

// Agenda del día para la app del profesional.
// GET /api/tenants/{slug}/agenda?date=YYYY-MM-DD
// MVP: endpoint abierto para la demo; en producción exige el JWT de Supabase
// Auth del profesional (la RLS de la BD ya restringe por tenant).
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const date =
    req.nextUrl.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "date debe ser YYYY-MM-DD" }, { status: 400 });
  }

  const tenant = await getTenantBySlug(slug);
  if (!tenant) return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });

  const dayStart = new Date(`${date}T00:00:00`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600_000);
  const [appointments, staff, services] = await Promise.all([
    getAppointmentsBetween(tenant.id, dayStart.toISOString(), dayEnd.toISOString()),
    getStaff(tenant.id),
    getServices(tenant.id),
  ]);

  return NextResponse.json({ date, tenant, staff, services, appointments });
}

// Registro rápido de cita manual (walk-in) desde el FAB de la app.
// POST /api/tenants/{slug}/agenda
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant) return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });

  let body: {
    staffId?: string;
    serviceId?: string;
    clientName?: string;
    clientPhone?: string;
    startTime?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const { staffId, serviceId, clientName, startTime } = body;
  if (!staffId || !serviceId || !clientName || !startTime) {
    return NextResponse.json({ error: "Faltan campos obligatorios" }, { status: 400 });
  }

  const [services, staff] = await Promise.all([getServices(tenant.id), getStaff(tenant.id)]);
  const service = services.find((s) => s.id === serviceId);
  if (!service) return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
  if (!staff.some((s) => s.id === staffId)) {
    return NextResponse.json({ error: "Profesional no encontrado" }, { status: 404 });
  }

  const start = new Date(startTime);
  if (isNaN(start.getTime())) {
    return NextResponse.json({ error: "Horario inválido" }, { status: 400 });
  }
  const end = new Date(start.getTime() + service.durationMin * 60_000);

  const appt = await createAppointment({
    tenantId: tenant.id,
    staffId,
    serviceId,
    clientName: clientName.trim(),
    clientPhone: (body.clientPhone ?? "").replace(/[\s-]/g, ""),
    startTime: start.toISOString(),
    endTime: end.toISOString(),
  });

  return NextResponse.json(appt, { status: 201 });
}
