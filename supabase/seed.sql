-- Datos de ejemplo para desarrollo local.
insert into tenants (id, name, slug) values
  ('11111111-1111-1111-1111-111111111111', 'Barbería Don Tito', 'don-tito');

insert into users (id, tenant_id, role, name, phone) values
  ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'ADMIN', 'Tito Pérez', '+56911111111'),
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'STAFF', 'Camila Soto', '+56922222222');

insert into services (tenant_id, name, duration_min, price) values
  ('11111111-1111-1111-1111-111111111111', 'Corte de pelo', 30, 8000),
  ('11111111-1111-1111-1111-111111111111', 'Corte + barba', 45, 12000),
  ('11111111-1111-1111-1111-111111111111', 'Afeitado clásico', 30, 7000);
