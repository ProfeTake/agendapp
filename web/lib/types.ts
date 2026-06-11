export type Role = "ADMIN" | "STAFF";
export type AppointmentStatus = "PENDING" | "CONFIRMED" | "CANCELED";

export interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export interface Staff {
  id: string;
  tenantId: string;
  role: Role;
  name: string;
  phone: string;
}

export interface Service {
  id: string;
  tenantId: string;
  name: string;
  durationMin: number;
  price: number | null;
}

export interface Appointment {
  id: string;
  tenantId: string;
  staffId: string;
  serviceId: string | null;
  clientName: string;
  clientPhone: string;
  startTime: string; // ISO 8601
  endTime: string; // ISO 8601
  status: AppointmentStatus;
  confirmToken: string | null;
}
