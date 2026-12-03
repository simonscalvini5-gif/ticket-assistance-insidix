import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { nowMs } from "@/lib/format";
import { addWeeks, isoWeek } from "./weeks";

type Db = SupabaseClient<Database>;

export const LATE_DAYS = 7;

export type OrderSettings = {
  supplier: string;
  contactName: string;
  contactEmail: string;
  paymentTerms: string;
  vat: number;
  deliveryAddress: string;
  leadWeeks: number;
  orderPrefix: string;
  nextOrderNum: number;
};

export async function loadOrderSettings(supabase: Db): Promise<OrderSettings> {
  const { data: c } = await supabase.from("cut_order_settings").select("*").eq("id", 1).maybeSingle();
  return {
    supplier: c?.supplier ?? "",
    contactName: c?.contact_name ?? "",
    contactEmail: c?.contact_email ?? "",
    paymentTerms: c?.payment_terms ?? "",
    vat: Number(c?.vat ?? 20),
    deliveryAddress: c?.delivery_address ?? "",
    leadWeeks: c?.lead_weeks ?? 1,
    orderPrefix: c?.order_prefix ?? "G",
    nextOrderNum: c?.next_order_num ?? 1,
  };
}

export type OrderLine = { sectionId: string; sectionName: string; supplierRef: string; qty: number; unitPrice: number };
export type Order = {
  id: string;
  number: string;
  kind: "immediate" | "planned";
  ref: string | null;
  status: "ordered" | "received" | "cancelled";
  arrivalDate: string | null;
  createdAt: string;
  createdByName: string | null;
  receivedAt: string | null;
  receivedByName: string | null;
  lines: OrderLine[];
  totalHt: number;
  late: boolean;
};

export async function loadOrders(supabase: Db, limit = 60): Promise<Order[]> {
  const { data } = await supabase
    .from("cut_orders")
    .select("id, number, kind, ref, status, arrival_date, created_at, created_by_name, received_at, received_by_name, cut_order_lines(section_id, section_name, supplier_ref, qty, unit_price)")
    .order("created_at", { ascending: false })
    .limit(limit);
  const now = nowMs();
  return (data ?? []).map((o) => {
    const lines = (o.cut_order_lines ?? []).map((l) => ({ sectionId: l.section_id, sectionName: l.section_name, supplierRef: l.supplier_ref, qty: l.qty, unitPrice: Number(l.unit_price) }));
    return {
      id: o.id,
      number: o.number,
      kind: o.kind === "planned" ? "planned" : "immediate",
      ref: o.ref,
      status: o.status === "received" ? "received" : o.status === "cancelled" ? "cancelled" : "ordered",
      arrivalDate: o.arrival_date,
      createdAt: o.created_at,
      createdByName: o.created_by_name,
      receivedAt: o.received_at,
      receivedByName: o.received_by_name,
      lines,
      totalHt: lines.reduce((s, l) => s + l.qty * l.unitPrice, 0),
      late: o.status === "ordered" && now - new Date(o.created_at).getTime() >= LATE_DAYS * 86400000,
    };
  });
}

/** Barres commandées pas encore reçues, par section. */
export async function loadPending(supabase: Db) {
  const { data } = await supabase.from("cut_order_lines").select("section_id, qty, cut_orders!inner(status)").eq("cut_orders.status", "ordered");
  const out: Record<string, number> = {};
  for (const l of data ?? []) out[l.section_id] = (out[l.section_id] ?? 0) + l.qty;
  return out;
}

export type PlanningRow = { id: string; week: string; machineId: string; qty: number; status: "todo" | "ordered" | "nothing"; orderId: string | null };

export async function loadPlanning(supabase: Db): Promise<PlanningRow[]> {
  const { data } = await supabase.from("cut_planning").select("id, week, machine_id, qty, status, order_id").order("week").order("created_at");
  return (data ?? []).map((r) => ({
    id: r.id,
    week: r.week,
    machineId: r.machine_id,
    qty: r.qty,
    status: r.status === "ordered" ? "ordered" : r.status === "nothing" ? "nothing" : "todo",
    orderId: r.order_id,
  }));
}

/** Points d'attention de l'Espace méthode : stock bas, bons à créer, réceptions en retard. */
export async function loadAlerts(supabase: Db) {
  const thisWeek = isoWeek(new Date(nowMs()));
  const [sectionsRes, settingsRes, orderSettings, planningRes, lateRes] = await Promise.all([
    supabase.from("cut_sections").select("id, name, brut_qty").eq("active", true).order("position"),
    supabase.from("cut_settings").select("alert_threshold").eq("id", 1).maybeSingle(),
    loadOrderSettings(supabase),
    supabase.from("cut_planning").select("id, week").eq("status", "todo").gte("week", thisWeek),
    supabase
      .from("cut_orders")
      .select("id, number")
      .eq("status", "ordered")
      .lte("created_at", new Date(nowMs() - LATE_DAYS * 86400000).toISOString()),
  ]);
  const threshold = settingsRes.data?.alert_threshold ?? 3;
  const lowStock = (sectionsRes.data ?? []).filter((s) => s.brut_qty <= threshold).map((s) => ({ id: s.id, name: s.name, qty: s.brut_qty }));
  const dueOrders = (planningRes.data ?? []).filter((r) => addWeeks(r.week, -orderSettings.leadWeeks) <= thisWeek);
  const lateOrders = lateRes.data ?? [];
  return { thisWeek, threshold, lowStock, dueOrders, lateOrders, count: (lowStock.length ? 1 : 0) + dueOrders.length + lateOrders.length };
}

export async function loadPrices(supabase: Db) {
  const { data } = await supabase.from("cut_section_prices").select("section_id, supplier_ref, unit_price");
  return Object.fromEntries((data ?? []).map((p) => [p.section_id, { supplierRef: p.supplier_ref, unitPrice: Number(p.unit_price) }])) as Record<
    string,
    { supplierRef: string; unitPrice: number }
  >;
}
