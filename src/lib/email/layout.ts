import { escapeHtml, textToHtml } from "./render";

export type EmailBranding = { siteName: string; logoUrl: string; primaryColor: string; appUrl: string };

/** Gabarit HTML compatible avec les clients de messagerie (tableaux, styles en ligne). */
export function emailLayout(opts: {
  branding: EmailBranding;
  bodyText: string;
  preheader?: string;
  accent?: string;
  badge?: { label: string; color: string } | null;
  cta?: { url: string; label: string } | null;
  details?: { label: string; value: string }[];
  footerNote?: string;
}): string {
  const { branding } = opts;
  const accent = opts.accent ?? branding.primaryColor;
  const details = (opts.details ?? []).filter((d) => d.value && d.value !== "—");
  const detailsHtml = details.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px 0;border-collapse:collapse;background:#f8fafc;border-radius:12px">
        ${details
          .map(
            (d) => `<tr>
              <td style="padding:8px 14px;font-size:13px;color:#64748b;white-space:nowrap;vertical-align:top">${escapeHtml(d.label)}</td>
              <td style="padding:8px 14px;font-size:14px;color:#0f172a;font-weight:600">${escapeHtml(d.value)}</td>
            </tr>`,
          )
          .join("")}
      </table>`
    : "";

  const badge = opts.badge
    ? `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${opts.badge.color};color:#ffffff;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase">${escapeHtml(opts.badge.label)}</span>`
    : "";

  const cta = opts.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 4px 0"><tr><td style="border-radius:12px;background:${accent}">
        <a href="${opts.cta.url}" style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">${escapeHtml(opts.cta.label)}</a>
      </td></tr></table>`
    : "";

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(branding.siteName)}</title></head>
<body style="margin:0;padding:0;background:#eef2f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a">
  <span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${escapeHtml(opts.preheader ?? "")}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px -20px rgba(15,23,42,.35)">
        <tr><td style="height:6px;background:linear-gradient(90deg,${accent},${branding.primaryColor})"></td></tr>
        <tr><td style="padding:22px 28px 6px 28px">
          <table role="presentation" width="100%"><tr>
            <td><img src="${branding.logoUrl}" alt="${escapeHtml(branding.siteName)}" height="40" style="height:40px;border-radius:10px;vertical-align:middle">
              <span style="font-size:15px;font-weight:700;color:#334155;margin-left:10px;vertical-align:middle">${escapeHtml(branding.siteName)}</span></td>
            <td align="right">${badge}</td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:18px 28px 8px 28px;font-size:15px;line-height:1.6;color:#1e293b">
          ${detailsHtml}
          ${textToHtml(opts.bodyText)}
          ${cta}
        </td></tr>
        <tr><td style="padding:18px 28px 26px 28px;font-size:12px;color:#94a3b8;border-top:1px solid #f1f5f9">
          ${escapeHtml(opts.footerNote ?? `Message automatique envoyé par ${branding.siteName}. Merci de ne pas répondre directement à cet e-mail.`)}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}
