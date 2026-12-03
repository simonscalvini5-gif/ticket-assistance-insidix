"use client";

import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { FileText, PackageCheck } from "lucide-react";
import { cancelOrder, receiveOrder } from "@/app/(app)/decoupe/methode/actions";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/misc";
import { formatEuro, shortName } from "@/lib/decoupe/labels";
import type { Order } from "@/lib/decoupe/methode";
import { cn } from "@/lib/utils";

const fmt = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

export function StatusPill({ order }: { order: Order }) {
  if (order.status === "received")
    return <span className="inline-flex items-center rounded-full bg-success/[0.1] px-2.5 py-0.5 text-[12.5px] font-semibold text-success">Reçue ✓ {order.receivedAt ? fmt(order.receivedAt) : ""}</span>;
  if (order.status === "cancelled") return <span className="inline-flex items-center rounded-full bg-sunken px-2.5 py-0.5 text-[12.5px] font-semibold text-subtle">Annulée</span>;
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold", order.late ? "bg-danger/[0.1] text-danger" : "bg-warning/[0.12] text-warning")}>
      {order.late ? "En retard" : "Commandée"}
    </span>
  );
}

export function ReceiveButton({ id, number }: { id: string; number: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="success"
      loading={pending}
      icon={<PackageCheck className="size-4" />}
      onClick={() =>
        start(async () => {
          const res = await receiveOrder(id);
          if (res.ok) toast.success(`Bon ${number} : ${res.message}`);
          else toast.error(res.error);
        })
      }
    >
      Réception reçue
    </Button>
  );
}

/** Bons de commande : réception (les barres entrent en stock), annulation, impression. */
export function OrdersList({ orders }: { orders: Order[] }) {
  if (!orders.length) return <EmptyState icon={<FileText />} title="Aucun bon de commande" description="Les bons créés depuis « Nouvelle commande » ou le planning apparaissent ici." />;
  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-line">
        {orders.map((o) => (
          <li key={o.id} className={cn("grid gap-3 px-5 py-4 sm:px-6 lg:grid-cols-[9rem_minmax(0,1fr)_auto] lg:items-center", o.status === "cancelled" && "opacity-60")}>
            <div>
              <Link href={`/decoupe/methode/bons/${o.id}`} className="font-mono text-[17px] font-semibold text-brand hover:underline">
                {o.number}
              </Link>
              <p className="text-[12.5px] text-subtle">{fmt(o.createdAt)}</p>
            </div>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-[14.5px] text-fg">
                <StatusPill order={o} />
                <span className="truncate">{o.ref || (o.kind === "planned" ? "Commande planifiée" : "Commande immédiate")}</span>
              </p>
              <p className="mt-1 text-[13.5px] text-muted">
                {o.lines.map((l) => `${shortName(l.sectionName)} × ${l.qty}`).join(" · ")}
                {o.totalHt > 0 && <span className="ml-2 font-mono text-subtle">{formatEuro(o.totalHt)} HT</span>}
                {o.arrivalDate && o.status === "ordered" && <span className="ml-2 text-subtle">· livraison attendue le {fmt(o.arrivalDate)}</span>}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              {o.status === "ordered" && <ReceiveButton id={o.id} number={o.number} />}
              <LinkButton href={`/decoupe/methode/bons/${o.id}`} variant="ghost" size="sm" icon={<FileText className="size-4" />}>
                Bon
              </LinkButton>
              {o.status === "ordered" && (
                <ConfirmButton
                  title={`Annuler le bon ${o.number} ?`}
                  description="La commande est marquée annulée (aucune barre n'entre en stock). Une ligne du planning liée redevient « à commander »."
                  confirmLabel="Annuler la commande"
                  onConfirm={() => cancelOrder(o.id)}
                >
                  Annuler
                </ConfirmButton>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
