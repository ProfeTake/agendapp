export interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export interface Staff {
  id: string;
  tenantId: string;
  role: "ADMIN" | "STAFF";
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
  startTime: string;
  endTime: string;
  status: "PENDING" | "CONFIRMED" | "CANCELED";
}

export interface AgendaResponse {
  date: string;
  tenant: Tenant;
  staff: Staff[];
  services: Service[];
  appointments: Appointment[];
}
