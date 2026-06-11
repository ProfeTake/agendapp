import type { Appointment } from "./types";

// Horario de atención del MVP. Más adelante esto vivirá en una tabla
// `working_hours` por tenant/staff.
export const OPEN_HOUR = 9;
export const CLOSE_HOUR = 19;
export const SLOT_STEP_MIN = 30;

export interface Slot {
  startTime: string; // ISO 8601
  staffId: string;
}

/**
 * Calcula los horarios disponibles de un día para un servicio, repartidos
 * entre el staff indicado y descontando las citas ya tomadas.
 */
export function availableSlots(
  dayISO: string, // "YYYY-MM-DD"
  durationMin: number,
  staffIds: string[],
  appointments: Appointment[]
): Slot[] {
  const slots: Slot[] = [];
  const now = Date.now();
  for (const staffId of staffIds) {
    const busy = appointments
      .filter((a) => a.staffId === staffId)
      .map((a) => ({ start: Date.parse(a.startTime), end: Date.parse(a.endTime) }));
    for (let hour = OPEN_HOUR; hour < CLOSE_HOUR; hour++) {
      for (let min = 0; min < 60; min += SLOT_STEP_MIN) {
        const start = new Date(`${dayISO}T${pad(hour)}:${pad(min)}:00`);
        const end = new Date(start.getTime() + durationMin * 60_000);
        if (start.getTime() <= now) continue;
        if (end.getHours() > CLOSE_HOUR || (end.getHours() === CLOSE_HOUR && end.getMinutes() > 0))
          continue;
        const overlaps = busy.some((b) => start.getTime() < b.end && end.getTime() > b.start);
        if (!overlaps) slots.push({ startTime: start.toISOString(), staffId });
      }
    }
  }
  return slots.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}
