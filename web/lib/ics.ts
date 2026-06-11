import type { Appointment, Tenant } from "./types";

/** Genera un archivo .ics para añadir la cita a Google/Apple Calendar. */
export function buildIcs(appt: Appointment, tenant: Tenant, serviceName: string): string {
  const fmt = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//agendapp//ES",
    "BEGIN:VEVENT",
    `UID:${appt.id}@agendapp`,
    `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${fmt(appt.startTime)}`,
    `DTEND:${fmt(appt.endTime)}`,
    `SUMMARY:${escapeIcs(`${serviceName} — ${tenant.name}`)}`,
    `DESCRIPTION:${escapeIcs(`Reserva a nombre de ${appt.clientName}`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}
