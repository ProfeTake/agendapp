import { NextRequest, NextResponse } from "next/server";
import {
  createAppointment,
  getAppointmentsBetween,
  getServices,
  getStaff,
  getTenantBySlug,
  verifyOtp,
} from "@/lib/db";
import { hashOtp } from "@/lib/otp";

interface BookingBody {
  tenantSlug?: string;
  serviceId?: string;
  staffId?: string;
  startTime?: string;
  clientName?: string;
  clientPhone?: string;
  otpCode?: string;
}

// Crea la reserva del cliente final. El código OTP se valida en la misma
// llamada para mantener el flujo "zero-friction" en un solo paso de red.
export async function POST(req: NextRequest) {
  let body: BookingBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const { tenantSlug, serviceId, staffId, startTime, clientName, otpCode } = body;
  const clientPhone = (body.clientPhone ?? "").replace(/[\s-]/g, "");
  if (!tenantSlug || !serviceId || !staffId || !startTime || !clientName || !clientPhone || !otpCode) {
    return NextResponse.json({ error: "Faltan campos obligatorios" }, { status: 400 });
  }

  const tenant = await getTenantBySlug(tenantSlug);
  if (!tenant) return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });

  const otpOk = await verifyOtp(clientPhone, hashOtp(clientPhone, otpCode));
  if (!otpOk) {
    return NextResponse.json({ error: "Código OTP incorrecto o expirado" }, { status: 401 });
  }

  const [services, staff] = await Promise.all([getServices(tenant.id), getStaff(tenant.id)]);
  const service = services.find((s) => s.id === serviceId);
  if (!service) return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
  if (!staff.some((s) => s.id === staffId)) {
    return NextResponse.json({ error: "Profesional no encontrado" }, { status: 404 });
  }

  const start = new Date(startTime);
  if (isNaN(start.getTime()) || start.getTime() <= Date.now()) {
    return NextResponse.json({ error: "Horario inválido" }, { status: 400 });
  }
  const end = new Date(start.getTime() + service.durationMin * 60_000);

  // Verifica que el cupo siga libre (la BD además lo garantiza con una
  // exclusion constraint anti-solapamiento).
  const dayStart = new Date(start);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600_000);
  const existing = await getAppointmentsBetween(
    tenant.id,
    dayStart.toISOString(),
    dayEnd.toISOString()
  );
  const taken = existing.some(
    (a) =>
      a.staffId === staffId &&
      start.getTime() < Date.parse(a.endTime) &&
      end.getTime() > Date.parse(a.startTime)
  );
  if (taken) {
    return NextResponse.json({ error: "Ese horario acaba de ser tomado" }, { status: 409 });
  }

  const appt = await createAppointment({
    tenantId: tenant.id,
    staffId,
    serviceId,
    clientName: clientName.trim(),
    clientPhone,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
  });

  return NextResponse.json(
    {
      id: appt.id,
      status: appt.status,
      startTime: appt.startTime,
      endTime: appt.endTime,
      icsUrl: `/api/appointments/${appt.id}/ics`,
    },
    { status: 201 }
  );
}
