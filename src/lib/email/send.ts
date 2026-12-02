import "server-only";
import { createTransport, type Transporter } from "nodemailer";
import { serverEnv } from "@/lib/env";

export type MailAttachment = { filename: string; content: Buffer; contentType?: string };
export type Mail = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: MailAttachment[];
};
export type SendResult = { ok: true; provider: string } | { ok: false; error: string };

let smtpTransport: Transporter | null = null;

/**
 * Envoie un e-mail via Resend (si RESEND_API_KEY) ou SMTP (si SMTP_HOST).
 * Sans configuration, l'e-mail est affiché dans la console (développement).
 */
export async function sendEmail(mail: Mail): Promise<SendResult> {
  const env = serverEnv();
  const to = (Array.isArray(mail.to) ? mail.to : [mail.to]).map((t) => t.trim()).filter(Boolean);
  if (to.length === 0) return { ok: false, error: "Aucun destinataire" };
  const from = env.emailFrom || "TDM Assistance <no-reply@localhost>";

  try {
    if (env.resendApiKey) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          reply_to: mail.replyTo,
          attachments: mail.attachments?.map((a) => ({
            filename: a.filename,
            content: a.content.toString("base64"),
            content_type: a.contentType,
          })),
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        console.error("[e-mail] Resend", res.status, body);
        return { ok: false, error: `Resend a refusé l'envoi (${res.status})` };
      }
      return { ok: true, provider: "resend" };
    }

    // SMTP renseigné mais mot de passe pas encore saisi : pas de tentative d'envoi (journal uniquement)
    if (env.smtpHost && env.smtpUser && !env.smtpPassword) {
      console.warn(`[e-mail non envoyé — SMTP_PASSWORD manquant] À : ${to.join(", ")} · Objet : ${mail.subject}`);
      return { ok: true, provider: "console" };
    }

    if (env.smtpHost) {
      smtpTransport ??= createTransport({
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpSecure,
        auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPassword } : undefined,
      });
      await smtpTransport.sendMail({
        from,
        to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        replyTo: mail.replyTo,
        attachments: mail.attachments,
      });
      return { ok: true, provider: "smtp" };
    }

    console.info(`\n[e-mail non envoyé — aucun fournisseur configuré]\nÀ : ${to.join(", ")}\nObjet : ${mail.subject}\n\n${mail.text}\n`);
    return { ok: true, provider: "console" };
  } catch (e) {
    console.error("[e-mail] échec", e);
    return { ok: false, error: e instanceof Error ? e.message : "Échec de l'envoi" };
  }
}
