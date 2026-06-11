"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Service, Tenant } from "@/lib/types";

interface Slot {
  startTime: string;
  staffId: string;
}

interface Booking {
  id: string;
  startTime: string;
  icsUrl: string;
}

type Step = "service" | "slot" | "otp" | "done";

const DAYS_AHEAD = 14;

export default function BookingFlow({
  tenant,
  services,
}: {
  tenant: Tenant;
  services: Service[];
}) {
  const [step, setStep] = useState<Step>("service");
  const [service, setService] = useState<Service | null>(null);
  const [day, setDay] = useState<string>(toDayISO(new Date()));
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);

  // Paso 2: disponibilidad del día seleccionado.
  useEffect(() => {
    if (!service) return;
    setSlots(null);
    fetch(`/api/tenants/${tenant.slug}/availability?date=${day}&serviceId=${service.id}`)
      .then((r) => r.json())
      .then((data) => setSlots(data.slots ?? []))
      .catch(() => setSlots([]));
  }, [tenant.slug, service, day]);

  if (step === "done" && booking && service) {
    return <SuccessScreen booking={booking} service={service} tenant={tenant} />;
  }

  if (step === "otp" && service && slot) {
    return (
      <OtpStep
        tenant={tenant}
        service={service}
        slot={slot}
        onBack={() => setStep("slot")}
        onBooked={(b) => {
          setBooking(b);
          setStep("done");
        }}
      />
    );
  }

  if (step === "slot" && service) {
    return (
      <section>
        <BackButton onClick={() => setStep("service")} label={service.name} />
        <DayCarousel selected={day} onSelect={setDay} />
        <TimeGrid
          slots={slots}
          onSelect={(s) => {
            setSlot(s);
            setStep("otp");
          }}
        />
      </section>
    );
  }

  // Paso 1: catálogo de servicios.
  return (
    <section aria-label="Servicios">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-400">
        Elige un servicio
      </h2>
      <ul className="flex flex-col gap-3">
        {services.map((s) => (
          <li key={s.id}>
            <button
              onClick={() => {
                setService(s);
                setStep("slot");
              }}
              className="flex min-h-[48px] w-full items-center justify-between rounded-2xl bg-card p-4 text-left transition active:scale-[0.98]"
            >
              <span>
                <span className="block font-semibold">{s.name}</span>
                <span className="text-sm text-neutral-400">{s.durationMin} min</span>
              </span>
              <span className="font-semibold text-accent">
                {s.price != null ? formatCLP(s.price) : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// --- Paso 2: carrusel de días + grilla de horas -----------------------------

function DayCarousel({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (day: string) => void;
}) {
  const days = useMemo(() => {
    const out: { iso: string; weekday: string; day: number }[] = [];
    for (let i = 0; i < DAYS_AHEAD; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      out.push({
        iso: toDayISO(d),
        weekday: d.toLocaleDateString("es-CL", { weekday: "short" }),
        day: d.getDate(),
      });
    }
    return out;
  }, []);

  return (
    <div className="-mx-4 mb-4 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Día">
      <div className="flex gap-2">
        {days.map((d) => {
          const active = d.iso === selected;
          return (
            <button
              key={d.iso}
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(d.iso)}
              className={`flex min-h-[64px] min-w-[56px] flex-col items-center justify-center rounded-2xl px-3 py-2 transition ${
                active ? "bg-accent text-black" : "bg-card text-neutral-300"
              }`}
            >
              <span className="text-xs uppercase">{d.weekday}</span>
              <span className="text-lg font-bold">{d.day}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TimeGrid({
  slots,
  onSelect,
}: {
  slots: Slot[] | null;
  onSelect: (slot: Slot) => void;
}) {
  if (slots === null) {
    return <p className="py-8 text-center text-neutral-500">Buscando horas…</p>;
  }
  if (slots.length === 0) {
    return <p className="py-8 text-center text-neutral-500">No quedan horas para este día.</p>;
  }
  // Una hora puede estar libre con más de un profesional; se muestra una vez.
  const unique = new Map<string, Slot>();
  for (const s of slots) if (!unique.has(s.startTime)) unique.set(s.startTime, s);

  return (
    <div className="grid grid-cols-3 gap-2" aria-label="Horas disponibles">
      {[...unique.values()].map((s) => (
        <button
          key={s.startTime}
          onClick={() => onSelect(s)}
          className="min-h-[48px] rounded-xl bg-card font-semibold text-neutral-100 transition active:scale-[0.96] active:bg-accent active:text-black"
        >
          {formatTime(s.startTime)}
        </button>
      ))}
    </div>
  );
}

// --- Paso 3: captura de datos + OTP -----------------------------------------

function OtpStep({
  tenant,
  service,
  slot,
  onBack,
  onBooked,
}: {
  tenant: Tenant;
  service: Service;
  slot: Slot;
  onBack: () => void;
  onBooked: (b: Booking) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendOtp = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Error al enviar el código");
      setOtpSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al enviar el código");
    } finally {
      setBusy(false);
    }
  }, [phone]);

  const confirm = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantSlug: tenant.slug,
          serviceId: service.id,
          staffId: slot.staffId,
          startTime: slot.startTime,
          clientName: name,
          clientPhone: phone,
          otpCode: code,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo confirmar la reserva");
      onBooked({ id: data.id, startTime: data.startTime, icsUrl: data.icsUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo confirmar la reserva");
    } finally {
      setBusy(false);
    }
  }, [tenant.slug, service.id, slot, name, phone, code, onBooked]);

  return (
    <section>
      <BackButton onClick={onBack} label={`${service.name} · ${formatDayTime(slot.startTime)}`} />
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (otpSent) confirm();
          else sendOtp();
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm text-neutral-400">Tu nombre</span>
          <input
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-[48px] rounded-xl bg-card px-4 outline-none focus:ring-2 focus:ring-accent"
            placeholder="Nombre y apellido"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-neutral-400">Tu teléfono</span>
          <input
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={otpSent}
            className="min-h-[48px] rounded-xl bg-card px-4 outline-none focus:ring-2 focus:ring-accent disabled:opacity-60"
            placeholder="+56 9 1234 5678"
          />
        </label>

        {otpSent && (
          <label className="flex flex-col gap-1">
            <span className="text-sm text-neutral-400">Código que te enviamos</span>
            {/* autocomplete="one-time-code": iOS/Android sugieren el código del
                SMS sobre el teclado (TDD §1.1, paso 3). */}
            <input
              required
              autoFocus
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="min-h-[48px] rounded-xl bg-card px-4 text-center text-2xl tracking-[0.5em] outline-none focus:ring-2 focus:ring-accent"
              placeholder="••••••"
            />
          </label>
        )}

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={busy || (otpSent && code.length !== 6)}
          className="min-h-[52px] rounded-2xl bg-accent font-bold text-black transition active:scale-[0.98] disabled:opacity-50"
        >
          {busy ? "Un momento…" : otpSent ? "Confirmar reserva" : "Enviarme el código"}
        </button>
        {otpSent && (
          <button
            type="button"
            onClick={sendOtp}
            disabled={busy}
            className="text-sm text-neutral-400 underline"
          >
            Reenviar código
          </button>
        )}
      </form>
    </section>
  );
}

// --- Paso 4: confirmación visual ---------------------------------------------

function SuccessScreen({
  booking,
  service,
  tenant,
}: {
  booking: Booking;
  service: Service;
  tenant: Tenant;
}) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-4xl text-black">
        ✓
      </div>
      <h2 className="text-2xl font-bold">¡Hora reservada!</h2>
      <p className="text-neutral-300">
        {service.name} en {tenant.name}
        <br />
        <strong>{formatDayTime(booking.startTime)}</strong>
      </p>
      <a
        href={booking.icsUrl}
        className="mt-4 flex min-h-[52px] w-full max-w-xs items-center justify-center rounded-2xl bg-card font-semibold text-accent"
      >
        Añadir a mi calendario (.ics)
      </a>
    </section>
  );
}

// --- Utilidades ---------------------------------------------------------------

function BackButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className="mb-4 flex min-h-[44px] items-center gap-2 text-sm text-neutral-400"
    >
      <span aria-hidden>←</span> {label}
    </button>
  );
}

function toDayISO(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

function formatDayTime(iso: string): string {
  return new Date(iso).toLocaleString("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatCLP(value: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
}
