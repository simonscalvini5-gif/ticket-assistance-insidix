import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;

export type CutSection = {
  id: string;
  name: string;
  family: "profile" | "goulotte";
  position: number;
  active: boolean;
  minKeep: number | null;
  /** Chute mini effective : réglage de la section, sinon plus petite pièce des machines, sinon réglage général */
  effectiveMinKeep: number;
  autoMinKeep: number | null;
  lotSize: number;
  brutQty: number;
};

export type CutMachine = {
  id: string;
  name: string;
  image: "cp3" | "cp3xl";
  position: number;
  active: boolean;
  pieces: { id: string; sectionId: string; length: number; qty: number; position: number }[];
};

export type CutChute = { id: string; num: number; sectionId: string; length: number; createdAt: string };

export type CutData = {
  settings: { barLength: number; kerf: number; minKeep: number; alertThreshold: number };
  sections: CutSection[];
  machines: CutMachine[];
  chutes: CutChute[];
};

/** Données de l'atelier (lecture autorisée à tout compte actif). `all` inclut les éléments désactivés. */
export async function loadCutData(supabase: Db, opts: { all?: boolean } = {}): Promise<CutData> {
  const [settingsRes, sectionsRes, machinesRes, piecesRes, chutesRes] = await Promise.all([
    supabase.from("cut_settings").select("bar_length, kerf, min_keep, alert_threshold").eq("id", 1).maybeSingle(),
    supabase.from("cut_sections").select("id, name, family, position, active, min_keep, lot_size, brut_qty").order("position").order("name"),
    supabase.from("cut_machines").select("id, name, image, position, active").order("position").order("name"),
    supabase.from("cut_machine_pieces").select("id, machine_id, section_id, length, qty, position").order("position"),
    supabase.from("cut_chutes").select("id, num, section_id, length, created_at").order("length").order("num"),
  ]);

  const s = settingsRes.data;
  const settings = {
    barLength: s?.bar_length ?? 2000,
    kerf: Number(s?.kerf ?? 5),
    minKeep: s?.min_keep ?? 100,
    alertThreshold: s?.alert_threshold ?? 3,
  };

  const machinesAll: CutMachine[] = (machinesRes.data ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    image: m.image === "cp3xl" ? "cp3xl" : "cp3",
    position: m.position,
    active: m.active,
    pieces: (piecesRes.data ?? [])
      .filter((p) => p.machine_id === m.id)
      .map((p) => ({ id: p.id, sectionId: p.section_id, length: p.length, qty: p.qty, position: p.position })),
  }));

  const autoMin: Record<string, number> = {};
  for (const m of machinesAll) {
    if (!m.active) continue;
    for (const p of m.pieces) if (!(autoMin[p.sectionId] <= p.length)) autoMin[p.sectionId] = p.length;
  }

  const sectionsAll: CutSection[] = (sectionsRes.data ?? []).map((x) => ({
    id: x.id,
    name: x.name,
    family: x.family === "goulotte" ? "goulotte" : "profile",
    position: x.position,
    active: x.active,
    minKeep: x.min_keep,
    autoMinKeep: autoMin[x.id] ?? null,
    effectiveMinKeep: x.min_keep ?? autoMin[x.id] ?? settings.minKeep,
    lotSize: x.lot_size,
    brutQty: x.brut_qty,
  }));

  const activeSections = new Set(sectionsAll.filter((x) => x.active).map((x) => x.id));
  return {
    settings,
    sections: opts.all ? sectionsAll : sectionsAll.filter((x) => x.active),
    machines: opts.all
      ? machinesAll
      : machinesAll.filter((m) => m.active).map((m) => ({ ...m, pieces: m.pieces.filter((p) => activeSections.has(p.sectionId)) })),
    chutes: (chutesRes.data ?? []).map((c) => ({ id: c.id, num: c.num, sectionId: c.section_id, length: c.length, createdAt: c.created_at })),
  };
}
