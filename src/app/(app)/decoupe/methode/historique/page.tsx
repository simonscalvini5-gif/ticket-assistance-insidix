import type { Metadata } from "next";
import { HistoryList, type HistoryOp } from "@/components/decoupe/methode/history-list";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe · Historique" };

const LIMIT = 80;

/** Historique des découpes, regroupé par opération, avec annulation de la dernière. */
export default async function DecoupeHistoriquePage() {
  const supabase = await createClient();
  const [opsRes, sectionsRes] = await Promise.all([
    supabase
      .from("cut_operations")
      .select("id, seq, kind, ref, created_at, created_by_name, cancelled_at, cancelled_by, cut_history(position, section_id, cuts, source, source_length, source_num, remainder, kept, kept_num)")
      .order("seq", { ascending: false })
      .limit(LIMIT),
    supabase.from("cut_sections").select("id, name, family"),
  ]);
  const secs = new Map((sectionsRes.data ?? []).map((s) => [s.id, s]));
  const ops: HistoryOp[] = (opsRes.data ?? []).map((o) => ({
    id: o.id,
    kind: o.kind === "plan" ? "plan" : o.kind === "miscut" ? "miscut" : "cut",
    ref: o.ref,
    createdAt: o.created_at,
    by: o.created_by_name,
    cancelledAt: o.cancelled_at,
    cancelledBy: o.cancelled_by,
    lines: [...(o.cut_history ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((h) => ({
        section: secs.get(h.section_id)?.name ?? "?",
        family: secs.get(h.section_id)?.family === "goulotte" ? ("goulotte" as const) : ("profile" as const),
        cuts: h.cuts,
        source: h.source === "chute" ? "chute" : h.source === "erreur" ? "erreur" : "barre",
        sourceLength: h.source_length,
        sourceNum: h.source_num,
        remainder: h.remainder,
        kept: h.kept,
        keptNum: h.kept_num,
      })),
  }));
  const lastActive = ops.find((o) => !o.cancelledAt)?.id ?? null;
  return <HistoryList ops={ops} lastActiveId={lastActive} limit={LIMIT} />;
}
