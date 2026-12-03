import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { PrintButton } from "@/components/decoupe/methode/print-button";
import { ReceiveButton, StatusPill } from "@/components/decoupe/methode/orders-list";
import { LinkButton } from "@/components/ui/button";
import { formatEuro } from "@/lib/decoupe/labels";
import { loadOrders } from "@/lib/decoupe/methode";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";

export const metadata: Metadata = { title: "Bon de commande" };

const frDate = (d: string) => new Date(d).toLocaleDateString("fr-FR");

/** Bon de commande imprimable (modèle INSIDIX) : « Imprimer / PDF » depuis le navigateur. */
export default async function BonDeCommandePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: o }, list] = await Promise.all([
    supabase
      .from("cut_orders")
      .select("id, number, kind, ref, status, arrival_date, supplier_name, supplier, contact_name, contact_email, payment_terms, delivery_address, vat, notes, created_at, created_by_name")
      .eq("id", id)
      .maybeSingle(),
    loadOrders(supabase, 200),
  ]);
  if (!o) notFound();
  const order = list.find((x) => x.id === id);
  const lines = order?.lines ?? [];
  const ht = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const vat = Number(o.vat);
  const tva = (ht * vat) / 100;
  const pricesKnown = lines.some((l) => l.unitPrice > 0);

  const label = (t: string) => (
    <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#1b2d4f]">
      {t}
      <span className="mt-1 block h-[2px] w-12 rounded-full bg-accent" />
    </p>
  );

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center gap-2.5">
        <LinkButton href="/decoupe/methode#bons" variant="ghost" icon={<ArrowLeft className="size-4" />}>
          Bons de commande
        </LinkButton>
        <span className="mr-auto">{order && <StatusPill order={order} />}</span>
        {order?.status === "ordered" && <ReceiveButton id={o.id} number={o.number} />}
        <PrintButton />
      </div>

      <article className="mx-auto max-w-[820px] overflow-hidden rounded-2xl bg-white text-[#1f2a44] shadow-[var(--shadow-deep)] ring-1 ring-line print:max-w-none print:rounded-none print:shadow-none print:ring-0">
        <div className="h-2 bg-[linear-gradient(90deg,#1f3f84,#2f6a9c)]" />
        <div className="p-7 sm:p-10">
          <header className="flex flex-wrap items-start justify-between gap-6 border-b-[3px] border-[#1f3f84] pb-5">
            <BrandLogo height={46} />
            <div className="text-right">
              <p className="font-head text-[26px] font-bold uppercase tracking-[0.04em] text-[#1f3f84]">Bon de commande</p>
              <p className="font-mono text-[20px] font-semibold">{o.number}</p>
              <p className="text-[13px] text-[#4f5662]">Date : {frDate(o.created_at)}</p>
            </div>
          </header>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="rounded-xl border border-[#d9dee6] p-4">
              {label("Fournisseur")}
              {o.supplier_name || o.supplier ? (
                <>
                  {o.supplier_name && <p className="text-[15px] font-semibold">{o.supplier_name}</p>}
                  <p className="whitespace-pre-line text-[14px] leading-relaxed">{o.supplier}</p>
                </>
              ) : (
                <p className="text-[14px] text-[#7a8291]">— à renseigner dans Paramètres › Fournisseurs —</p>
              )}
            </div>
            <div className="rounded-xl border border-[#d9dee6] p-4">
              {label("Adresse de livraison")}
              <p className="whitespace-pre-line text-[14px] leading-relaxed">{o.delivery_address || "—"}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 text-[13.5px] sm:grid-cols-3">
            <div>
              {label("Contact")}
              <p>{o.contact_name || o.created_by_name || "—"}</p>
              {o.contact_email && <p className="text-[#4f5662]">{o.contact_email}</p>}
            </div>
            <div>
              {label("Livraison souhaitée")}
              <p>{o.arrival_date ? frDate(o.arrival_date) : "Dès que possible"}</p>
            </div>
            <div>
              {label("Référence")}
              <p>{o.ref || (o.kind === "planned" ? "Commande planifiée" : "Commande immédiate")}</p>
            </div>
          </div>

          <table className="mt-7 w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="bg-[#1b2d4f] text-left text-[11.5px] uppercase tracking-[0.1em] text-white">
                <th className="px-3 py-2.5">Référence</th>
                <th className="px-3 py-2.5">Désignation</th>
                <th className="px-3 py-2.5 text-right">Qté</th>
                <th className="px-3 py-2.5 text-right">P.U. HT</th>
                <th className="px-3 py-2.5 text-right">Montant HT</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i} className="border-b border-[#d9dee6] odd:bg-[#f2f4f7]">
                  <td className="px-3 py-2.5 font-mono">{l.supplierRef || "—"}</td>
                  <td className="px-3 py-2.5">{l.sectionName.startsWith("Goulotte") ? l.sectionName : `Profilé ${l.sectionName}`} – barre brute</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold">{l.qty}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{l.unitPrice ? formatEuro(l.unitPrice) : "—"}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{l.unitPrice ? formatEuro(l.qty * l.unitPrice) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-5 flex flex-wrap items-start justify-between gap-6">
            <div className="text-[13px]">
              {label("Conditions de paiement")}
              <p>{o.payment_terms || "—"}</p>
            </div>
            {pricesKnown && (
              <table className="min-w-64 text-[14px]">
                <tbody>
                  <tr>
                    <td className="py-1 pr-6 text-[#4f5662]">Total HT</td>
                    <td className="py-1 text-right font-mono">{formatEuro(ht)}</td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-6 text-[#4f5662]">TVA {vat.toLocaleString("fr-FR")} %</td>
                    <td className="py-1 text-right font-mono">{formatEuro(tva)}</td>
                  </tr>
                  <tr className="border-t-2 border-[#1f3f84] font-semibold text-[#1f3f84]">
                    <td className="py-2 pr-6">Total TTC</td>
                    <td className="py-2 text-right font-mono text-[16px]">{formatEuro(ht + tva)}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          {o.notes && <p className="mt-8 whitespace-pre-line rounded-xl bg-[#f2f4f7] px-4 py-3 text-[13px] leading-relaxed text-[#1f2a44]">{o.notes}</p>}

          <footer className="mt-10 border-t border-[#d9dee6] pt-4 text-center text-[11.5px] text-[#7a8291]">
            TDM by INSIDIX · Bon de commande {o.number} · émis le {frDate(o.created_at)}
            {o.created_by_name ? ` par ${o.created_by_name}` : ""}
          </footer>
        </div>
      </article>
    </div>
  );
}
