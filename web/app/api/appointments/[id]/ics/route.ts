import { NextRequest, NextResponse } from "next/server";
import { getAppointmentById, getServices, getTenantById } from "@/lib/db";
import { buildIcs } from "@/lib/ics";

// Descarga del evento .ics para añadir la cita a Google/Apple Calendar.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const appt = await getAppointmentById(id);
  if (!appt) return NextResponse.json({ error: "Cita no encontrada" }, { status: 404 });

  const [tenant, services] = await Promise.all([
    getTenantById(appt.tenantId),
    getServices(appt.tenantId),
  ]);
  if (!tenant) return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });
  const serviceName = services.find((s) => s.id === appt.serviceId)?.name ?? "Cita";

  const ics = buildIcs(appt, tenant, serviceName);
  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="reserva-${appt.id}.ics"`,
    },
  });
}
