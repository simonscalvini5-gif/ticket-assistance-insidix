import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleCheck, ListTodo } from "lucide-react";
import { TicketCard } from "@/components/tickets/ticket-card";
import { TypeTileLink } from "@/components/tickets/type-tile";
import { EmptyState } from "@/components/ui/misc";
import { can, requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { TICKET_LIST_SELECT } from "@/lib/tickets/queries";
import { OPEN_STATUSES } from "@/lib/tickets/status";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Accueil" };

const VIEWS = [
  { key: "en-cours", label: "En cours" },
  { key: "termines", label: "Terminés" },
] as const;

/** Accueil : une rubrique carrée par type de demande, puis « Mes tickets » et leur avancement. */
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

  return (
    <div className="space-y-12">
      <section className="animate-fade-up">
        <p className="eyebrow flex items-center gap-2">
          <span className="inline-block size-[5px] bg-accent" aria-hidden />
          {formatDate(new Date(), "EEEE d MMMM yyyy")}
        </p>
        <h1 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-fg sm:text-[38px]">
          {hello} {user.firstName || user.fullName}
        </h1>
        {can(user, "create_ticket") ? (
          <>
            <p className="mt-2 max-w-2xl text-[15px] text-muted sm:text-base">
              Que voulez-vous signaler ? Choisissez une rubrique : le Bureau Méthode est prévenu immédiatement.
            </p>
            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {(types ?? []).map((t, i) => (
                <TypeTileLink key={t.id} type={t} index={i} href={`/tickets/nouveau?type=${t.code}`} />
              ))}
            </div>
          </>
        ) : (
          <p className="mt-2 text-muted">Suivez ici vos tickets et leur avancement.</p>
        )}
      </section>

      {can(user, "view_all_tickets") && (
        <Link href="/methode" className="glass group flex items-center gap-4 rounded-xl px-5 py-4 transition-colors hover:border-line-strong">
          <span className="eyebrow">Bureau Méthode</span>
          <span className="flex-1 text-sm text-fg">
            {newCount.count ? `${newCount.count} nouveau${newCount.count > 1 ? "x" : ""} ticket${newCount.count > 1 ? "s" : ""} à prendre en charge` : "Aucun nouveau ticket en attente"}
          </span>
          <ArrowRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
        </Link>
      )}

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
          <h2 className="text-xl font-semibold tracking-tight text-fg">Mes tickets</h2>
          <div className="flex" role="tablist">
            {VIEWS.map((v) => (
              <Link
                key={v.key}
                href={v.key === "en-cours" ? "/accueil" : `/accueil?vue=${v.key}`}
                role="tab"
                aria-selected={view === v.key}
                scroll={false}
                className={cn(
                  "relative inline-flex h-9 items-center gap-2 px-3 text-[13px] font-medium transition-colors",
                  view === v.key ? "text-fg" : "text-subtle hover:text-fg",
                )}
              >
                {v.label}
                <span className="tabular font-mono text-[11px] text-subtle">{String(counts[v.key]).padStart(2, "0")}</span>
                {view === v.key && <span className="absolute inset-x-3 -bottom-[13px] h-[2px] bg-[var(--primary)]" aria-hidden />}
              </Link>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <EmptyState
            icon={view === "termines" ? <CircleCheck /> : <ListTodo />}
            title={view === "en-cours" ? "Aucun ticket en cours" : "Aucun ticket terminé"}
            description={view === "en-cours" ? "Choisissez une rubrique ci-dessus pour signaler un problème ou proposer une idée." : "Vos tickets résolus et clôturés apparaîtront ici."}
          />
        ) : (
          <div className="space-y-2">
            {shown.map((t) => (
              <TicketCard key={t.id} ticket={t} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
