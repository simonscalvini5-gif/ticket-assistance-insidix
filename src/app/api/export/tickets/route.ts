import type { NextRequest } from "next/server";
import { can, getCurrentUser } from "@/lib/auth";
import { addSheet, newWorkbook, TICKET_COLUMNS, ticketRow, workbookResponse } from "@/lib/export/excel";
import { getAppearance } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { applyFilters, parseFilters } from "@/lib/tickets/filters";
import { TICKET_SELECT } from "@/lib/tickets/queries";

/** Export Excel de la liste filtrée du Bureau Méthode. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !can(user, "export_data") || !can(user, "view_all_tickets")) return new Response("Accès refusé", { status: 403 });
  const f = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const supabase = await createClient();
  let q = supabase.from("tickets").select(TICKET_SELECT);
  q = applyFilters(q, f, user.id).order("created_at", { ascending: false }).limit(10000);
  const { data, error } = await q;
  if (error) return new Response("Export impossible", { status: 500 });

  const appearance = await getAppearance();
  const wb = newWorkbook(appearance.site_name);
  addSheet(wb, "Tickets", TICKET_COLUMNS, (data ?? []).map(ticketRow));
  const stamp = new Date().toISOString().slice(0, 10);
  return workbookResponse(wb, `tickets-${stamp}.xlsx`);
}
