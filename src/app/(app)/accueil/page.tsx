import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleCheck, Inbox, ListTodo, Plus, Sparkles } from "lucide-react";
import { TicketCard } from "@/components/tickets/ticket-card";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { EmptyState } from "@/components/ui/misc";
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
      <section className="flex flex-col gap-1">
        <p className="text-sm font-semibold capitalize text-subtle">{formatDate(new Date(), "EEEE d MMMM")}</p>
        <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          {hello} <span className="text-brand-gradient">{user.firstName || user.fullName}</span> 👋
        </h1>
      </section>

      {can(user, "create_ticket") && (
        <section className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Link href="/tickets/nouveau" className="block rounded-4xl" aria-label="Créer un ticket">
            <TiltCard intensity={7} depth={40}>
              <div className="bg-brand-gradient relative flex h-full min-h-48 items-center gap-6 overflow-hidden rounded-4xl p-7 text-white shadow-[0_30px_60px_-25px_var(--brand)] sm:p-9">
                <div className="absolute -right-10 -top-16 size-64 rounded-full bg-white/15 blur-2xl" aria-hidden />
                <div className="absolute -bottom-20 left-1/3 size-56 rounded-full bg-fuchsia-400/25 blur-3xl" aria-hidden />
                <span className="relative grid size-20 shrink-0 place-items-center rounded-3xl bg-white/20 shadow-inner ring-1 ring-white/40 backdrop-blur sm:size-24">
                  <Plus className="size-11 sm:size-12" strokeWidth={2.6} />
                </span>
                <span className="relative">
                  <span className="block text-3xl font-extrabold tracking-tight sm:text-4xl">Créer un ticket</span>
                  <span className="mt-2 block text-base text-white/85 sm:text-lg">Problème, demande d&apos;aide ou idée — moins de 2 minutes</span>
                </span>
                <ArrowRight className="relative ml-auto hidden size-8 shrink-0 sm:block" />
              </div>
            </TiltCard>
          </Link>

          <div className="glass rounded-4xl p-5">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-fg">
              <Sparkles className="size-4 text-brand" /> Accès rapide
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {(types ?? []).slice(0, 8).map((t) => (
                <Link
                  key={t.id}
                  href={`/tickets/nouveau?type=${t.code}`}
                  className="flex min-h-14 items-center gap-2.5 rounded-2xl bg-surface-strong/70 px-3 py-2 text-sm font-semibold text-fg ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98]"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: t.color }}>
                    <DynamicIcon name={t.icon} className="size-5" />
                  </span>
                  <span className="line-clamp-2 leading-tight">{t.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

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
          <h2 className="text-2xl font-bold tracking-tight text-fg">Mes tickets</h2>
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
                  view === v.key ? "bg-surface-strong text-fg shadow" : "text-subtle hover:text-fg",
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
