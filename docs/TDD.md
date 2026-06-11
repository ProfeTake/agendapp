# Documento de Arquitectura y Diseño Técnico (TDD)
## SaaS de Agendamiento Mobile-First

**Resumen del Proyecto:** Sistema Micro-SaaS de bajo costo ($2.000 CLP/mes) para profesionales independientes. Permite la gestión de agenda desde una app móvil nativa y agendamiento sin fricción para el cliente final mediante web móvil, con validación OTP y recordatorios automatizados.

---

## 1. Propuesta UX/UI Mobile-First

### 1.1 Flujo del Cliente Final (Web Móvil Ultra-Ligera)
* **Paso 1: Landing Minimalista.** Carga en < 1 segundo (SSR). Visualiza logo, nombre del local y catálogo de servicios.
* **Paso 2: Calendario "Thumb-Friendly".** Carrusel horizontal de días y grilla de botones táctiles amplios (mínimo 48x48px) con horas disponibles.
* **Paso 3: Captura y Validación OTP (Zero-Friction).**
  * Formulario: Nombre y Teléfono.
  * Uso de `<input autocomplete="one-time-code" />` para que iOS/Android lean el SMS/WhatsApp y sugieran el código OTP nativamente sobre el teclado.
* **Paso 4: Confirmación Visual.** Pantalla de éxito con botón `.ics` para añadir a Google/Apple Calendar.

### 1.2 Flujo del Profesional (App Móvil - React Native/Expo)
* **Navegación Base:** Bottom Tabs (`Agenda` | `Clientes` | `Ajustes`).
* **Dashboard (Agenda):** Vista Timeline vertical. Soporte para múltiples empleados mediante una Top Tab Bar deslizable horizontalmente.
* **Quick Action (FAB):** Botón flotante inferior derecho para registrar citas manuales (walk-ins) en 2 toques.

### 1.3 UI Design System
* **Tipografía:** Inter o Roboto (Alta legibilidad en exteriores).
* **Colores:** Modo oscuro por defecto (`#121212` fondo, `#1E1E1E` tarjetas). Acento vibrante para Call to Actions (`#00FF66` o `#007AFF`).
* **Accesibilidad:** Hitboxes de 44x44 pt y contrastes WCAG AAA.

---

## 2. Arquitectura Técnica y Seguridad

### 2.1 Stack Tecnológico "Zero-Cost" (MVP)
* **Frontend Cliente:** Next.js (App Router) + TailwindCSS alojado en Vercel.
* **App Profesional:** React Native + Expo (Facilita OTA updates mediante EAS y notificaciones Push gratuitas).
* **Backend & DB:** Supabase (PostgreSQL + Auth + API).
* **API Layer:** REST con OpenAPI/Swagger (Óptimo para consumo por agentes de IA).

### 2.2 Estrategia Multi-Tenant y Seguridad
* **Aislamiento de Datos:** Uso de Base de Datos Única con `tenant_id`. Se aplica **Row Level Security (RLS)** en Supabase asegurando que un usuario solo pueda realizar operaciones CRUD sobre su propio `tenant_id`. Costo de escalabilidad cercano a cero.
* **Seguridad OTP:** Rate Limiting en el endpoint `/api/send-otp` (Ej. máximo 3 intentos por IP/Teléfono cada 10 minutos).

### 2.3 Esquema de Base de Datos (Prisma)

```prisma
model Tenant {
  id           String        @id @default(uuid())
  name         String
  slug         String        @unique // [app.tu-saas.com/slug](https://app.tu-saas.com/slug)
  users        User[]
  services     Service[]
  appointments Appointment[]
}

model User {
  id       String @id @default(uuid())
  tenantId String
  role     Role   @default(STAFF) // ADMIN, STAFF, CLIENT
  name     String
  phone    String
  tenant   Tenant @relation(fields: [tenantId], references: [id])
}

model Service {
  id          String @id @default(uuid())
  tenantId    String
  name        String
  durationMin Int    // ej: 30, 45, 60
  price       Float?
  tenant      Tenant @relation(fields: [tenantId], references: [id])
}

model Appointment {
  id            String   @id @default(uuid())
  tenantId      String
  staffId       String
  clientName    String
  clientPhone   String
  startTime     DateTime
  endTime       DateTime
  status        Status   @default(PENDING) // PENDING, CONFIRMED, CANCELED
  confirmToken  String?  @unique // Token de un solo uso
  tenant        Tenant   @relation(fields: [tenantId], references: [id])
}

enum Role { ADMIN, STAFF }
enum Status { PENDING, CONFIRMED, CANCELED }