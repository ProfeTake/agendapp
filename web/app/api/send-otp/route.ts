import { NextRequest, NextResponse } from "next/server";
import { saveOtp } from "@/lib/db";
import { deliverOtp, generateOtpCode, hashOtp, OTP_TTL_MS } from "@/lib/otp";
import { rateLimitOtp } from "@/lib/rate-limit";

const PHONE_RE = /^\+?[0-9]{8,15}$/;

export async function POST(req: NextRequest) {
  let body: { phone?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const phone = (body.phone ?? "").replace(/[\s-]/g, "");
  if (!PHONE_RE.test(phone)) {
    return NextResponse.json({ error: "Teléfono inválido" }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimitOtp(ip, phone)) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera 10 minutos." },
      { status: 429 }
    );
  }

  const code = generateOtpCode();
  await saveOtp(phone, hashOtp(phone, code), OTP_TTL_MS);
  await deliverOtp(phone, code);

  return NextResponse.json({ ok: true, ttlSeconds: OTP_TTL_MS / 1000 });
}
