import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CircleCheck, Factory, PackageX, Truck } from "lucide-react";
import { OrderBuilder } from "@/components/decoupe/methode/order-builder";
import { OrdersList } from "@/components/decoupe/methode/orders-list";
import { SectionTitle } from "@/components/ui/misc";
import { loadCutData } from "@/lib/decoupe/load";
import { loadAlerts, loadOrderSettings, loadOrders, loadPending, loadPrices, loadSuppliers, supplierNames } from "@/lib/decoupe/methode";
import { weekLabel } from "@/lib/decoupe/weeks";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe · Commandes" };

/** Commandes de barres brutes : points d'attention, nouvelle commande, bons de commande. */
export default async function DecoupeCommandesPage() {
  const supabase = await createClient();
  const [data, orders, pending, prices, alerts, orderSettings, suppliers] = await Promise.all([
    loadCutData(supabase),
    loadOrders(supabase),
    loadPending(supabase),
    loadPrices(supabase),
    loadAlerts(supabase),
    loadOrderSettings(supabase),
    loadSuppliers(supabase),
  ]);
  const nextNumber = `${orderSettings.orderPrefix}${String(orderSettings.nextOrderNum).padStart(5, "0")}`;

  const items = [
    alerts.noSupplier && {
      key: "supplier",
      icon: <Factory />,
      tone: "warning" as const,
      title: "Fournisseur à renseigner",
      text: "Ajoutez votre fournisseur (nom, adresse, conditions) : il sera repris sur les bons de commande.",
      href: "/decoupe/methode/parametres#fournisseurs",
      cta: "Ouvrir les paramètres",
    },
    alerts.lowStock.length > 0 && {
      key: "stock",
      icon: <PackageX />,
      tone: "danger" as const,
      title: "Stock de barres bas",
      text: `${alerts.lowStock.map((s) => `${s.name} : ${s.qty} (alerte à ${s.threshold})`).join(" · ")}`,
      href: "/decoupe/methode/stock",
      cta: "Voir le stock",
    },
    alerts.dueOrders.length > 0 && {
      key: "plan",
      icon: <CalendarClock />,
      tone: "warning" as const,
      title: `${alerts.dueOrders.length} fabrication${alerts.dueOrders.length > 1 ? "s" : ""} à commander`,
      text: `Planning : ${[...new Set(alerts.dueOrders.map((r) => weekLabel(r.week)))].join(", ")} – créez le bon de commande.`,
      href: "/decoupe/methode/planning",
      cta: "Ouvrir le planning",
    },
    alerts.lateOrders.length > 0 && {
      key: "late",
      icon: <Truck />,
      tone: "danger" as const,
      title: "Réception non validée",
      text: `${alerts.lateOrders.map((o) => o.number).join(", ")} : commandé il y a plus de ${alerts.lateDays} jours. Livraison arrivée ? Cliquez « Réception reçue ». Sinon, relancez le fournisseur.`,
      href: "#bons",
      cta: "Voir les bons",
    },
  ].filter((x) => !!x);

  return (
    <div className="space-y-14">
      <section>
        <SectionTitle title="À faire" />
        {items.length === 0 ? (
          <p className="glass flex items-center gap-3 rounded-2xl px-5 py-4 text-[15px] text-muted">
            <CircleCheck className="size-5 text-success" /> Tout est en ordre : stock suffisant, aucune commande en attente.
          </p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-3">
            {items.map((a) => (
              <Link
                key={a.key}
                href={a.href}
                className="glass lift group flex gap-4 rounded-2xl p-5"
              >
                <span
                  className={
                    a.tone === "danger"
                      ? "grid size-11 shrink-0 place-items-center rounded-full bg-danger/[0.1] text-danger [&_svg]:size-5"
                      : "grid size-11 shrink-0 place-items-center rounded-full bg-warning/[0.14] text-warning [&_svg]:size-5"
                  }
                >
                  {a.icon}
                </span>
                <span className="min-w-0">
                  <span className="block font-head text-[18px] font-bold text-fg">{a.title}</span>
                  <span className="mt-0.5 block text-[14px] text-muted">{a.text}</span>
                  <span className="mt-2 block text-[13.5px] font-semibold text-brand group-hover:underline">{a.cta} →</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle title="Nouvelle commande" aside={<p className="text-[14px] text-subtle">Prochain bon : <b className="font-mono text-fg">{nextNumber}</b></p>} />
        <OrderBuilder data={data} pending={pending} prices={prices} nextNumber={nextNumber} suppliers={supplierNames(data.sections, suppliers)} />
      </section>

      <section id="bons" className="scroll-mt-28">
        <SectionTitle title="Bons de commande" aside={<p className="text-[14px] text-subtle">« Réception reçue » fait entrer les barres en stock.</p>} />
        <OrdersList orders={orders} />
      </section>
    </div>
  );
}
