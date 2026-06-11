import crypto from "crypto";

export const OTP_TTL_MS = 5 * 60 * 1000;

export function generateOtpCode(): string {
  // 6 dígitos, criptográficamente aleatorios.
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashOtp(phone: string, code: string): string {
  const secret = process.env.OTP_SECRET ?? "dev-secret";
  return crypto.createHmac("sha256", secret).update(`${phone}:${code}`).digest("hex");
}

/**
 * Envía el OTP por SMS/WhatsApp. En el MVP queda como stub que loguea en
 * consola; producción debe integrarse con Twilio Verify o WhatsApp Cloud API.
 */
export async function deliverOtp(phone: string, code: string): Promise<void> {
  if (process.env.NODE_ENV !== "production") {
    console.log(`[OTP] código para ${phone}: ${code}`);
    return;
  }
  // TODO(producción): integrar proveedor de SMS/WhatsApp.
  console.warn(`[OTP] sin proveedor de SMS configurado; código no entregado a ${phone}`);
}
