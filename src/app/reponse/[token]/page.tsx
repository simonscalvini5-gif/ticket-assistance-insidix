import { createHash } from "node:crypto";
import type { Metadata } from "next";
import { Clock, LinkIcon } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { CriticalityBadge } from "@/components/ui/badge";
import { formatDateTime, nowMs } from "@/lib/format";
import { getAppearance } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTicketById, ticketDescriptionText, ticketLocation } from "@/lib/tickets/queries";
import { ResponseForm } from "./response-form";

export const metadata: Metadata = { title: "Demande d'informations", robots: { index: false, follow: false } };

/** Page publique (sans compte) ouverte depuis le lien sécurisé reçu par e-mail. */
export default async function ResponsePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const appearance = await getAppearance();
  const admin = createAdminClient();

  const valid = /^[A-Za-z0-9_-]{30,}$/.test(token);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { data: request } = valid
    ? await admin
        .from("info_requests")
        .select("id, ticket_id, message, recipient_name, recipient_email, requested_by_name, expires_at, use_count, max_uses, revoked")
        .eq("token_hash", tokenHash)
        .maybeSingle()
    : { data: null };

  const usable = request && !request.revoked && new Date(request.expires_at).getTime() > nowMs() && request.use_count < request.max_uses;
  const { data: ticket } = usable ? await getTicketById(admin, request.ticket_id) : { data: null };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:py-14">
      <BrandLogo logoUrl={appearance.logo_url} siteName={appearance.site_name} size={44} />
      <div className="glass-strong mt-8 rounded-4xl p-6 sm:p-9">
        {!usable || !ticket ? (
          <div className="py-6 text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-3xl bg-amber-500/15 text-amber-600">
              <LinkIcon className="size-8" />
            </div>
            <h1 className="mt-5 text-2xl font-bold text-fg">Ce lien n&apos;est plus valide</h1>
            <p className="mt-2 text-muted">Il a expiré, a déjà été utilisé ou a été désactivé. Contactez la personne qui vous a écrit si besoin.</p>
          </div>
        ) : (
          <>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand">Demande d&apos;informations</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-fg sm:text-3xl">
              {ticket.number} – {ticket.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
              <CriticalityBadge criticality={ticket.criticality} />
              <span>{ticketLocation(ticket)}</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-4" /> Lien valable jusqu&apos;au {formatDateTime(request.expires_at)}
              </span>
            </div>

            <section className="mt-6 rounded-3xl bg-brand/5 p-5 ring-1 ring-brand/15">
              <p className="text-sm font-semibold text-fg">Message de {request.requested_by_name ?? "l'équipe TDM"} :</p>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-fg">{request.message}</p>
            </section>

            <details className="mt-4 rounded-3xl bg-sunken p-5">
              <summary className="cursor-pointer text-sm font-semibold text-fg">Voir le détail du ticket</summary>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">{ticketDescriptionText(ticket)}</p>
            </details>

            <div className="mt-8">
              <ResponseForm token={token} />
            </div>
          </>
        )}
      </div>
      <p className="mt-6 text-center text-xs text-subtle">Lien personnel et sécurisé — ne le transférez pas.</p>
    </main>
  );
}
