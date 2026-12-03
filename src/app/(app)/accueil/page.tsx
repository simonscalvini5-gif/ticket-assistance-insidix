import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheck, Inbox, ListTodo } from "lucide-react";
import { TicketCard } from "@/components/tickets/ticket-card";
import { TypeTileLink } from "@/components/tickets/type-tile";
import { EmptyState, PageHeader, SectionTitle } from "@/components/ui/misc";
import { can, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TICKET_LIST_SELECT } from "@/lib/tickets/queries";
import { OPEN_STATUSES } from "@/lib/tickets/status";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Accueil" };

const VIEWS = [
  { key: "en-cours", label: "En cours" },
  { key: "termines", label: "Terminés" },
] as const;

/** Accueil : bandeau d'accueil, une rubrique par type de demande, puis « Mes tickets » et leur avancement. */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const view = VIEWS.find((v) => v.key === params.vue)?.key ?? "en-cours";
  const supabase = await createClient();

  const [{ data: tickets }, { data: types }, newCount] = await Promise.all([
    supabase.from("tickets").select(TICKET_LIST_SELECT).eq("created_by", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("request_types").select("id, code, label, description, icon, color").eq("hidden", false).order("position"),
    can(user, "view_all_tickets")
      ? supabase.from("tickets").select("id", { count: "exact", head: true }).eq("status", "nouveau").eq("archived", false)
      : Promise.resolve({ count: 0 }),
  ]);

  const all = tickets ?? [];
  const open = all.filter((t) => OPEN_STATUSES.includes(t.status));
  const done = all.filter((t) => !OPEN_STATUSES.includes(t.status));
  const shown = view === "en-cours" ? open : done;
  const counts = { "en-cours": open.length, termines: done.length };
  const hour = new Date().getHours();
  const hello = hour < 5 || hour >= 18 ? "Bonsoir" : "Bonjour";

  const firstName = user.firstName || user.fullName;

  return (
    <div>
      <PageHeader
        eyebrow="Atelier · Assistance"
        title={`${hello} ${firstName}`}
        description={
          can(user, "create_ticket")
            ? "Un problème, une idée ? Choisissez une rubrique : le Bureau Méthode est prévenu immédiatement."
            : "Suivez ici vos tickets et leur avancement."
        }
      />

      <div className="space-y-14">
        {can(user, "create_ticket") && (
          <section>
            <SectionTitle title="Que voulez-vous signaler ?" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
              {(types ?? []).map((t, i) => (
                <TypeTileLink key={t.id} type={t} href={`/tickets/nouveau?type=${t.code}`} index={i} />
              ))}
            </div>
          </section>
        )}

        {can(user, "view_all_tickets") && (
          <Link href="/methode" className="glass lift group flex items-center gap-4 rounded-2xl px-5 py-4 sm:px-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/[0.08] text-brand">
              <Inbox className="size-5" strokeWidth={1.75} />
            </span>
            <span className="flex-1 text-[15px] font-medium text-fg">
              {newCount.count ? `${newCount.count} nouveau${newCount.count > 1 ? "x" : ""} ticket${newCount.count > 1 ? "s" : ""} à prendre en charge` : "Aucun nouveau ticket en attente"}
            </span>
            <ArrowRight className="size-5 text-subtle transition-transform group-hover:translate-x-1 group-hover:text-brand" />
          </Link>
        )}

        <section>
          <SectionTitle
            title="Mes tickets"
            aside={
              <div className="inline-flex rounded-full bg-sunken p-1" role="tablist">
                {VIEWS.map((v) => (
                  <Link
                    key={v.key}
                    href={v.key === "en-cours" ? "/accueil" : `/accueil?vue=${v.key}`}
                    role="tab"
                    aria-selected={view === v.key}
                    scroll={false}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-full px-4 text-[14px] font-medium transition-all",
                      view === v.key ? "bg-surface text-brand shadow-[0_2px_8px_rgb(21_43_92/0.12)]" : "text-subtle hover:text-fg",
                    )}
                  >
                    {v.label}
                    <span
                      className={cn(
                        "tabular grid h-5 min-w-5 place-items-center rounded-full px-1.5 font-mono text-[12px] font-semibold",
                        view === v.key ? "bg-primary text-white" : "bg-line text-muted",
                      )}
                    >
                      {counts[v.key]}
                    </span>
                  </Link>
                ))}
              </div>
            }
          />

          {shown.length === 0 ? (
            <EmptyState
              icon={view === "termines" ? <CircleCheck /> : <ListTodo />}
              title={view === "en-cours" ? "Aucun ticket en cours" : "Aucun ticket terminé"}
              description={view === "en-cours" ? "Choisissez une rubrique ci-dessus pour signaler un problème ou proposer une idée." : "Vos tickets résolus et clôturés apparaîtront ici."}
            />
          ) : (
            <div className="space-y-3">
              {shown.map((t, i) => (
                <div key={t.id} className="animate-rise" style={{ "--i": i } as CSSProperties}>
                  <TicketCard ticket={t} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
