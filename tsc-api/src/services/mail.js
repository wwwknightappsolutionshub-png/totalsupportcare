import { config } from "../config.js";

/**
 * Send transactional email (MFA codes). Uses SMTP when configured; otherwise logs (dev).
 */
export async function sendTransactionalEmail({ to, subject, text, html }) {
  const recipient = String(to || "").trim();
  if (!recipient) throw new Error("missing_recipient");

  if (!config.smtp.enabled) {
    if (config.isProd) {
      throw new Error("smtp_not_configured");
    }
    console.info(`[mail:dev] to=${recipient} subject=${subject}\n${text}`);
    return { ok: true, dev: true };
  }

  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth:
      config.smtp.user && config.smtp.pass
        ? { user: config.smtp.user, pass: config.smtp.pass }
        : undefined,
  });

  await transport.sendMail({
    from: config.smtp.from,
    to: recipient,
    subject,
    text,
    html: html || text,
  });

  return { ok: true };
}