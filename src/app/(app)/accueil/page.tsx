import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleCheck, Inbox, ListTodo, Plus } from "lucide-react";
import { TicketCard } from "@/components/tickets/ticket-card";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { TiltCard } from "@/components/ui/tilt-card";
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
  { key: "tous", label: "Tous" },
] as const;

export default async function HomePage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const view = VIEWS.find((v) => v.key === params.vue)?.key ?? "en-cours";
  const supabase = await createClient();

  const [{ data: tickets }, { data: types }, newCount] = await Promise.all([
    supabase.from("tickets").select(TICKET_LIST_SELECT).eq("created_by", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("request_types").select("id, code, label, icon, color").eq("hidden", false).order("position"),
    can(user, "view_all_tickets")
      ? supabase.from("tickets").select("id", { count: "exact", head: true }).eq("status", "nouveau").eq("archived", false)
      : Promise.resolve({ count: 0 }),
  ]);

  const all = tickets ?? [];
  const open = all.filter((t) => OPEN_STATUSES.includes(t.status));
  const done = all.filter((t) => !OPEN_STATUSES.includes(t.status));
  const shown = view === "en-cours" ? open : view === "termines" ? done : all;
  const counts = { "en-cours": open.length, termines: done.length, tous: all.length };
  const hour = new Date().getHours();
  const hello = hour < 5 || hour >= 18 ? "Bonsoir" : "Bonjour";

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={formatDate(new Date(), "EEEE d MMMM")}
        title={
          <>
            {hello} {user.firstName || user.fullName}
          </>
        }
        description="Un problème, une question ou une idée ? Créez un ticket : le Bureau Méthode est prévenu immédiatement."
      >
        {can(user, "create_ticket") && (
          <div className="grid gap-4 lg:grid-cols-[1.1fr_1.4fr]">
            <Link href="/tickets/nouveau" className="block rounded-3xl" aria-label="Créer un ticket">
              <TiltCard intensity={7} depth={36}>
                <div className="relative flex h-full min-h-40 items-center gap-5 overflow-hidden rounded-3xl bg-accent p-6 text-[#1f2a44] shadow-[0_24px_50px_-20px_rgb(0_0_0/0.5)] sm:p-7">
                  <span className="grid size-[4.5rem] shrink-0 place-items-center rounded-2xl bg-[#1f2a44] text-accent shadow-inner sm:size-20">
                    <Plus className="size-10 sm:size-11" strokeWidth={2.6} />
                  </span>
                  <span>
                    <span className="font-head block text-3xl font-bold leading-none sm:text-4xl">Créer un ticket</span>
                    <span className="mt-2 block text-base font-medium text-[#1f2a44]/80">Moins de 2 minutes · photo possible</span>
                  </span>
                  <ArrowRight className="ml-auto hidden size-8 shrink-0 sm:block" />
                </div>
              </TiltCard>
            </Link>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" style={{ perspective: 700 }}>
              {(types ?? []).slice(0, 8).map((t) => (
                <Link
                  key={t.id}
                  href={`/tickets/nouveau?type=${t.code}`}
                  className="glass-on-dark group flex min-h-[4.5rem] items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-medium text-white transition hover:-translate-y-1 hover:bg-white/15 active:scale-[0.98]"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl text-white shadow-md transition group-hover:scale-110" style={{ backgroundColor: t.color }}>
                    <DynamicIcon name={t.icon} className="size-5" />
                  </span>
                  <span className="line-clamp-2 leading-tight">{t.label}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </PageHeader>

      {can(user, "view_all_tickets") && (
        <Link
          href="/methode"
          className="glass flex items-center gap-4 rounded-3xl p-5 transition hover:-translate-y-0.5 hover:shadow-deep"
        >
          <span className="grid size-12 place-items-center rounded-2xl bg-brand/10 text-brand">
            <Inbox className="size-6" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold text-fg">Espace Bureau Méthode</span>
            <span className="block text-sm text-muted">
              {newCount.count ? `${newCount.count} nouveau${newCount.count > 1 ? "x" : ""} ticket${newCount.count > 1 ? "s" : ""} à prendre en charge` : "Aucun nouveau ticket en attente"}
            </span>
          </span>
          <ArrowRight className="size-5 text-subtle" />
        </Link>
      )}

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-fg">Mes tickets</h2>
          <div className="inline-flex rounded-2xl bg-sunken p-1" role="tablist">
            {VIEWS.map((v) => (
              <Link
                key={v.key}
                href={v.key === "en-cours" ? "/accueil" : `/accueil?vue=${v.key}`}
                role="tab"
                aria-selected={view === v.key}
                scroll={false}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition",
                  view === v.key ? "bg-surface-strong text-brand shadow" : "text-subtle hover:text-fg",
                )}
              >
                {v.label}
                <span className={cn("rounded-full px-2 py-0.5 text-xs", view === v.key ? "bg-brand text-white" : "bg-fg/5")}>{counts[v.key]}</span>
              </Link>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <EmptyState
            icon={view === "termines" ? <CircleCheck className="size-8" /> : <ListTodo className="size-8" />}
            title={view === "en-cours" ? "Aucun ticket en cours" : view === "termines" ? "Aucun ticket terminé" : "Vous n'avez pas encore créé de ticket"}
            description="Un souci sur votre poste, une question ou une idée ? Créez un ticket : le Bureau Méthode est prévenu immédiatement."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {shown.map((t) => (
              <TicketCard key={t.id} ticket={t} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
