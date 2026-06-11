-- Migración inicial: esquema multi-tenant + Row Level Security (TDD §2.2 / §2.3)
-- Estrategia: base de datos única con tenant_id en cada tabla y RLS que
-- garantiza que un usuario autenticado solo opera sobre su propio tenant.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type role as enum ('ADMIN', 'STAFF');
create type status as enum ('PENDING', 'CONFIRMED', 'CANCELED');

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table tenants (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  slug       text not null unique,
  created_at timestamptz not null default now()
);

create table users (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references tenants (id),
  -- Vincula la fila con el usuario de Supabase Auth (auth.users).
  auth_id    uuid unique,
  role       role not null default 'STAFF',
  name       text not null,
  phone      text not null,
  created_at timestamptz not null default now()
);
create index users_tenant_idx on users (tenant_id);

create table services (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants (id),
  name         text not null,
  duration_min int  not null check (duration_min > 0),
  price        numeric,
  created_at   timestamptz not null default now()
);
create index services_tenant_idx on services (tenant_id);

create table appointments (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants (id),
  staff_id      uuid not null references users (id),
  service_id    uuid references services (id),
  client_name   text not null,
  client_phone  text not null,
  start_time    timestamptz not null,
  end_time      timestamptz not null,
  status        status not null default 'PENDING',
  confirm_token text unique, -- token de un solo uso para confirmar/cancelar
  created_at    timestamptz not null default now(),
  check (end_time > start_time)
);
create index appointments_agenda_idx on appointments (tenant_id, staff_id, start_time);

-- Evita doble reserva: dos citas no canceladas del mismo staff no pueden solaparse.
create extension if not exists btree_gist;
alter table appointments add constraint appointments_no_overlap
  exclude using gist (
    staff_id with =,
    tstzrange(start_time, end_time) with &&
  ) where (status <> 'CANCELED');

create table otp_codes (
  id         uuid primary key default gen_random_uuid(),
  phone      text not null,
  code_hash  text not null,
  expires_at timestamptz not null,
  attempts   int not null default 0,
  verified   boolean not null default false,
  created_at timestamptz not null default now()
);
create index otp_codes_phone_idx on otp_codes (phone, created_at);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table tenants      enable row level security;
alter table users        enable row level security;
alter table services     enable row level security;
alter table appointments enable row level security;
alter table otp_codes    enable row level security;

-- Tenant del usuario autenticado (profesional logueado en la app móvil).
create or replace function current_tenant_id() returns uuid
language sql stable security definer set search_path = public as $$
  select tenant_id from users where auth_id = auth.uid()
$$;

-- Lectura pública mínima para la web de agendamiento (landing por slug).
create policy "public read tenants"  on tenants  for select using (true);
create policy "public read services" on services for select using (true);

-- Los profesionales solo operan dentro de su tenant.
create policy "tenant read users" on users
  for select using (tenant_id = current_tenant_id());
create policy "tenant manage users" on users
  for all using (tenant_id = current_tenant_id())
  with check (tenant_id = current_tenant_id());

create policy "tenant manage services" on services
  for all using (tenant_id = current_tenant_id())
  with check (tenant_id = current_tenant_id());

create policy "tenant manage appointments" on appointments
  for all using (tenant_id = current_tenant_id())
  with check (tenant_id = current_tenant_id());

-- otp_codes y la creación de citas del cliente final se manejan exclusivamente
-- desde la API (service role), nunca desde el navegador: sin políticas públicas.
