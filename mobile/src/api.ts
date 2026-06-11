import type { AgendaResponse, Appointment } from "./types";

// URL del backend (las rutas /api de la web Next.js). En desarrollo apunta a
// la IP local del equipo donde corre `npm run dev` del paquete web.
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";
const TENANT_SLUG = process.env.EXPO_PUBLIC_TENANT_SLUG ?? "don-tito";

export async function fetchAgenda(date: string): Promise<AgendaResponse> {
  const res = await fetch(`${API_URL}/api/tenants/${TENANT_SLUG}/agenda?date=${date}`);
  if (!res.ok) throw new Error("No se pudo cargar la agenda");
  return res.json();
}

export interface WalkInInput {
  staffId: string;
  serviceId: string;
  clientName: string;
  clientPhone?: string;
  startTime: string;
}

export async function createWalkIn(input: WalkInInput): Promise<Appointment> {
  const res = await fetch(`${API_URL}/api/tenants/${TENANT_SLUG}/agenda`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? "No se pudo crear la cita");
  }
  return res.json();
}
