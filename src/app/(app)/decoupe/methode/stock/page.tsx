import type { Metadata } from "next";
import { StockBoard } from "@/components/decoupe/methode/stock-board";
import { loadCutData } from "@/lib/decoupe/load";
import { loadPending } from "@/lib/decoupe/methode";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe · Stock" };

/** Stock : barres brutes (ajout / retrait), chutes numérotées, derniers mouvements. */
export default async function DecoupeStockPage() {
  const supabase = await createClient();
  const [data, pending, movesRes] = await Promise.all([
    loadCutData(supabase),
    loadPending(supabase),
    supabase.from("cut_brut_moves").select("id, section_id, delta, reason, created_at, created_by_name").order("created_at", { ascending: false }).limit(40),
  ]);
  return (
    <StockBoard
      sections={data.sections}
      chutes={data.chutes}
      pending={pending}
      threshold={data.settings.alertThreshold}
      barLength={data.settings.barLength}
      moves={(movesRes.data ?? []).map((m) => ({ id: m.id, sectionId: m.section_id, delta: m.delta, reason: m.reason, createdAt: m.created_at, by: m.created_by_name }))}
    />
  );
}
