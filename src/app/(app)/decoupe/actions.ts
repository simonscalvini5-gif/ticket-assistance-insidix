"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, assertPermission, runAction } from "@/lib/auth";
import { loadCutData } from "@/lib/decoupe/load";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/utils";

const refresh = () => revalidatePath("/decoupe", "layout");

const barSchema = z.object({
  section_id: z.string().uuid(),
  source: z.enum(["chute", "barre"]),
  chute_id: z.string().uuid().optional(),
  pieces: z.array(z.number().int().positive().max(12000)).min(1).max(200),
});
const planSchema = z.object({
  bars: z.array(barSchema).min(1, "Le plan est vide.").max(400),
  kind: z.enum(["cut", "plan"]),
  ref: z.string().trim().max(120).optional(),
});

/** Stock du moment (chutes et barres brutes), relu juste avant un calcul. */
export async function fetchCutStock() {
  return runAction(async () => {
    await assertPermission();
    const supabase = await createClient();
    const data = await loadCutData(supabase);
    return { chutes: data.chutes, bruts: Object.fromEntries(data.sections.map((s) => [s.id, s.brutQty])) as Record<string, number> };
  });
}

/** Valide une découpe (une pièce) ou un plan complet : chutes retirées, restes numérotés, barres déduites. */
export async function applyCutPlan(input: z.input<typeof planSchema>) {
  return runAction(async () => {
    await assertPermission();
    const parsed = planSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0]?.message ?? "Plan invalide.");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("cut_apply_plan", {
      p_bars: parsed.data.bars,
      p_kind: parsed.data.kind,
      p_ref: parsed.data.ref ?? undefined,
    });
    if (error) throw new ActionError(friendlyError(error));
    refresh();
    const res = data as { operation_id: string; kept: (number | null)[] };
    return { kept: res.kept ?? [] };
  });
}

/** Erreur de coupe : rebut si trop court, sinon la pièce rejoint le stock de chutes. */
export async function declareMiscut(sectionId: string, length: number) {
  return runAction(async () => {
    await assertPermission();
    if (!z.string().uuid().safeParse(sectionId).success) throw new ActionError("Choisissez une section.");
    if (!Number.isInteger(length) || length <= 0) throw new ActionError("Saisissez la longueur réellement coupée (en mm).");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("cut_miscut", { p_section: sectionId, p_length: length });
    if (error) throw new ActionError(friendlyError(error));
    refresh();
    return data as { kept: boolean; num: number | null; min_keep: number };
  });
}
