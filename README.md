# AgendApp — Micro-SaaS de Agendamiento Mobile-First

Sistema de agendamiento de bajo costo ($2.000 CLP/mes) para profesionales
independientes, implementado según el [Documento de Arquitectura y Diseño
Técnico](docs/TDD.md): web móvil ultra-ligera para el cliente final con
validación OTP, y app móvil (Expo) para que el profesional gestione su agenda.

## Estructura del monorepo

| Carpeta | Descripción |
| --- | --- |
| `web/` | Next.js (App Router) + TailwindCSS. Web de reservas del cliente final **y** API REST (`/api/*`). Deploy pensado para Vercel. |
| `mobile/` | App del profesional en React Native + Expo (Bottom Tabs: Agenda, Clientes, Ajustes; FAB para walk-ins). |
| `prisma/` | `schema.prisma`: fuente de verdad del modelo de datos (TDD §2.3). |
| `supabase/` | Migración SQL con el esquema multi-tenant + **Row Level Security** y datos seed de demo. |
| `docs/` | TDD original. |

## Web del cliente final (`web/`)

Flujo en 4 pasos (TDD §1.1): landing SSR con catálogo → carrusel de días +
grilla de horas táctiles (botones ≥48px) → nombre + teléfono con OTP
(`autocomplete="one-time-code"` para autocompletar desde el SMS) →
confirmación con descarga `.ics`.

```bash
cd web
npm install
npm run dev   # http://localhost:3000/don-tito (tenant demo)
```

Sin variables de entorno corre en **modo demo** (datos en memoria y el código
OTP se imprime en la consola del servidor). Con las variables de
`web/.env.example` usa Supabase.

### API REST

Especificación OpenAPI en [`web/public/openapi.yaml`](web/public/openapi.yaml)
(servida en `/openapi.yaml`). Endpoints principales:

- `POST /api/send-otp` — envía OTP. Rate limit: 3 intentos por IP/teléfono cada 10 min (TDD §2.2).
- `POST /api/appointments` — crea la reserva validando el OTP en la misma llamada.
- `GET /api/appointments/{id}/ics` — evento de calendario.
- `GET /api/tenants/{slug}/availability?date=&serviceId=` — horas disponibles.
- `GET|POST /api/tenants/{slug}/agenda` — agenda del día y registro de walk-ins (consumido por la app móvil).

## App del profesional (`mobile/`)

```bash
cd mobile
npm install
EXPO_PUBLIC_API_URL=http://<ip-local>:3000 npx expo start
```

- **Agenda:** timeline vertical del día con Top Tab Bar deslizable por empleado.
- **FAB (＋):** registra una cita manual (walk-in) en 2 toques.
- **Clientes / Ajustes:** listado derivado de citas y datos del negocio.

## Base de datos y seguridad

1. Crear un proyecto en [Supabase](https://supabase.com) y aplicar
   `supabase/migrations/0001_init.sql` (y opcionalmente `supabase/seed.sql`).
2. **Multi-tenant:** BD única con `tenant_id` + políticas RLS — cada
   profesional solo opera sobre las filas de su propio tenant
   (`current_tenant_id()` resuelve el tenant desde `auth.uid()`).
3. Una *exclusion constraint* en `appointments` impide la doble reserva del
   mismo profesional a nivel de base de datos.
4. Los códigos OTP se guardan **hasheados** (HMAC-SHA256 con `OTP_SECRET`),
   expiran a los 5 minutos y admiten máximo 5 verificaciones fallidas.

## Pendientes para producción

- Integrar proveedor real de SMS/WhatsApp en `web/lib/otp.ts` (Twilio Verify / WhatsApp Cloud API).
- Autenticación del profesional (Supabase Auth) en los endpoints de agenda.
- Recordatorios automáticos (cron de Supabase Edge Functions + WhatsApp).
- Rate limiting distribuido (Upstash Redis) si se despliega multi-región.
