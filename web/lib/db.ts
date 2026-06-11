import { createClient, SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";
import type { Appointment, Service, Staff, Tenant } from "./types";

// Capa de datos: usa Supabase cuando hay credenciales y, si no, un almacén en
// memoria con datos demo para desarrollo local sin dependencias externas.

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;
if (SUPABASE_URL && SERVICE_ROLE_KEY) {
  supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

export const usingSupabase = supabase !== null;

interface OtpRecord {
  id: string;
  phone: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  verified: boolean;
  createdAt: string;
}

interface MemoryStore {
  tenants: Tenant[];
  staff: Staff[];
  services: Service[];
  appointments: Appointment[];
  otps: OtpRecord[];
}

const DEMO_TENANT_ID = "11111111-1111-1111-1111-111111111111";

function demoStore(): MemoryStore {
  return {
    tenants: [{ id: DEMO_TENANT_ID, name: "Barbería Don Tito", slug: "don-tito" }],
    staff: [
      { id: "22222222-2222-2222-2222-222222222222", tenantId: DEMO_TENANT_ID, role: "ADMIN", name: "Tito Pérez", phone: "+56911111111" },
      { id: "33333333-3333-3333-3333-333333333333", tenantId: DEMO_TENANT_ID, role: "STAFF", name: "Camila Soto", phone: "+56922222222" },
    ],
    services: [
      { id: "s1", tenantId: DEMO_TENANT_ID, name: "Corte de pelo", durationMin: 30, price: 8000 },
      { id: "s2", tenantId: DEMO_TENANT_ID, name: "Corte + barba", durationMin: 45, price: 12000 },
      { id: "s3", tenantId: DEMO_TENANT_ID, name: "Afeitado clásico", durationMin: 30, price: 7000 },
    ],
    appointments: [],
    otps: [],
  };
}

// El almacén demo se cuelga de globalThis para sobrevivir el hot-reload de Next.
const globalAny = globalThis as unknown as { __agendappStore?: MemoryStore };
function store(): MemoryStore {
  if (!globalAny.__agendappStore) globalAny.__agendappStore = demoStore();
  return globalAny.__agendappStore;
}

export async function getTenantBySlug(slug: string): Promise<Tenant | null> {
  if (supabase) {
    const { data } = await supabase.from("tenants").select("id, name, slug").eq("slug", slug).maybeSingle();
    return data as Tenant | null;
  }
  return store().tenants.find((t) => t.slug === slug) ?? null;
}

export async function getTenantById(id: string): Promise<Tenant | null> {
  if (supabase) {
    const { data } = await supabase.from("tenants").select("id, name, slug").eq("id", id).maybeSingle();
    return data as Tenant | null;
  }
  return store().tenants.find((t) => t.id === id) ?? null;
}

export async function getServices(tenantId: string): Promise<Service[]> {
  if (supabase) {
    const { data } = await supabase
      .from("services")
      .select("id, tenant_id, name, duration_min, price")
      .eq("tenant_id", tenantId);
    return (data ?? []).map((s) => ({
      id: s.id,
      tenantId: s.tenant_id,
      name: s.name,
      durationMin: s.duration_min,
      price: s.price,
    }));
  }
  return store().services.filter((s) => s.tenantId === tenantId);
}

export async function getStaff(tenantId: string): Promise<Staff[]> {
  if (supabase) {
    const { data } = await supabase
      .from("users")
      .select("id, tenant_id, role, name, phone")
      .eq("tenant_id", tenantId);
    return (data ?? []).map((u) => ({
      id: u.id,
      tenantId: u.tenant_id,
      role: u.role,
      name: u.name,
      phone: u.phone,
    }));
  }
  return store().staff.filter((s) => s.tenantId === tenantId);
}

export async function getAppointmentsBetween(
  tenantId: string,
  from: string,
  to: string
): Promise<Appointment[]> {
  if (supabase) {
    const { data } = await supabase
      .from("appointments")
      .select("*")
      .eq("tenant_id", tenantId)
      .neq("status", "CANCELED")
      .gte("start_time", from)
      .lt("start_time", to);
    return (data ?? []).map(mapAppointmentRow);
  }
  return store().appointments.filter(
    (a) =>
      a.tenantId === tenantId &&
      a.status !== "CANCELED" &&
      a.startTime >= from &&
      a.startTime < to
  );
}

export async function getAppointmentById(id: string): Promise<Appointment | null> {
  if (supabase) {
    const { data } = await supabase.from("appointments").select("*").eq("id", id).maybeSingle();
    return data ? mapAppointmentRow(data) : null;
  }
  return store().appointments.find((a) => a.id === id) ?? null;
}

export async function createAppointment(
  input: Omit<Appointment, "id" | "status" | "confirmToken">
): Promise<Appointment> {
  const confirmToken = crypto.randomBytes(24).toString("base64url");
  if (supabase) {
    const { data, error } = await supabase
      .from("appointments")
      .insert({
        tenant_id: input.tenantId,
        staff_id: input.staffId,
        service_id: input.serviceId,
        client_name: input.clientName,
        client_phone: input.clientPhone,
        start_time: input.startTime,
        end_time: input.endTime,
        status: "CONFIRMED",
        confirm_token: confirmToken,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapAppointmentRow(data);
  }
  const appt: Appointment = {
    ...input,
    id: crypto.randomUUID(),
    status: "CONFIRMED",
    confirmToken,
  };
  store().appointments.push(appt);
  return appt;
}

function mapAppointmentRow(row: Record<string, unknown>): Appointment {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    staffId: row.staff_id as string,
    serviceId: (row.service_id as string) ?? null,
    clientName: row.client_name as string,
    clientPhone: row.client_phone as string,
    startTime: row.start_time as string,
    endTime: row.end_time as string,
    status: row.status as Appointment["status"],
    confirmToken: (row.confirm_token as string) ?? null,
  };
}

// --- OTP -------------------------------------------------------------------

export async function saveOtp(phone: string, codeHash: string, ttlMs: number): Promise<void> {
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  if (supabase) {
    await supabase.from("otp_codes").insert({ phone, code_hash: codeHash, expires_at: expiresAt });
    return;
  }
  store().otps.push({
    id: crypto.randomUUID(),
    phone,
    codeHash,
    expiresAt,
    attempts: 0,
    verified: false,
    createdAt: new Date().toISOString(),
  });
}

const MAX_OTP_ATTEMPTS = 5;

export async function verifyOtp(phone: string, codeHash: string): Promise<boolean> {
  const now = new Date().toISOString();
  if (supabase) {
    const { data } = await supabase
      .from("otp_codes")
      .select("*")
      .eq("phone", phone)
      .eq("verified", false)
      .gt("expires_at", now)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data || data.attempts >= MAX_OTP_ATTEMPTS) return false;
    if (data.code_hash !== codeHash) {
      await supabase.from("otp_codes").update({ attempts: data.attempts + 1 }).eq("id", data.id);
      return false;
    }
    await supabase.from("otp_codes").update({ verified: true }).eq("id", data.id);
    return true;
  }
  const candidates = store()
    .otps.filter((o) => o.phone === phone && !o.verified && o.expiresAt > now)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const otp = candidates[0];
  if (!otp || otp.attempts >= MAX_OTP_ATTEMPTS) return false;
  if (otp.codeHash !== codeHash) {
    otp.attempts += 1;
    return false;
  }
  otp.verified = true;
  return true;
}
