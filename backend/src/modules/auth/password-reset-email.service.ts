import { env } from "../../config/env";

const escapeHtml = (value: string): string => value
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

export const passwordResetEmailConfigured = (): boolean => Boolean(env.RESEND_API_KEY && env.AUTH_EMAIL_FROM && env.PASSWORD_RESET_URL);

export const sendPasswordResetEmail = async (email: string, token: string): Promise<void> => {
  if (!env.RESEND_API_KEY || !env.AUTH_EMAIL_FROM || !env.PASSWORD_RESET_URL) {
    throw new Error("PASSWORD_RESET_EMAIL_NOT_CONFIGURED");
  }

  const resetUrl = new URL(env.PASSWORD_RESET_URL);
  resetUrl.hash = new URLSearchParams({ token }).toString();
  const safeUrl = escapeHtml(resetUrl.toString());
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.AUTH_EMAIL_FROM,
        to: [email],
        subject: "Restablece tu contraseña de ENGRAIN",
        text: `Recibimos una solicitud para cambiar la contraseña de tu cuenta ENGRAIN. Usa este enlace en los próximos 30 minutos: ${resetUrl.toString()}\n\nSi no solicitaste el cambio, ignora este mensaje.`,
        html: `<main style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#202830"><h1>Restablecer contraseña</h1><p>Recibimos una solicitud para cambiar la contraseña de tu cuenta ENGRAIN.</p><p><a href="${safeUrl}" style="display:inline-block;padding:12px 18px;background:#566246;color:#fff;text-decoration:none;border-radius:8px">Crear nueva contraseña</a></p><p>El enlace vence en 30 minutos y se puede usar una sola vez.</p><p>Si no solicitaste el cambio, ignora este mensaje; tu contraseña no cambiará.</p></main>`
      }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error("EMAIL_PROVIDER_REJECTED_REQUEST");
  } finally {
    clearTimeout(timeout);
  }
};
