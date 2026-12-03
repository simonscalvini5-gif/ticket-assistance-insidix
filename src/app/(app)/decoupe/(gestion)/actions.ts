"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, assertMethode, runAction } from "@/lib/auth";
import { isValidWeek } from "@/lib/decoupe/weeks";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/utils";

const refresh = () => {
  revalidatePath("/decoupe", "layout");
  revalidatePath("/methode/parametres", "layout");
};
const uuid = z.string().uuid();

/** Photo importée dans le stockage « decoupe » du projet (aucune adresse extérieure). */
const photoUrl = z
  .string()
  .trim()
  .max(500)
  .refine((u) => u === "" || u.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/decoupe/`), "Photo invalide : importez-la depuis cet écran.")
  .transform((u) => u || null);

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new ActionError(r.error.issues[0]?.message ?? "Saisie invalide.");
  return r.data;
}

async function db() {
  await assertMethode();
  return createClient();
}

function check(error: { message?: string; code?: string } | null) {
  if (error) throw new ActionError(friendlyError(error));
}

/* ---------------- Commandes (bons de commande) ---------------- */

const orderSchema = z.object({
  lines: z.array(z.object({ section_id: uuid, qty: z.number().int().min(0).max(1000) })).max(50),
  kind: z.enum(["immediate", "planned"]),
  ref: z.string().trim().max(160).optional(),
  arrival: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  planningId: uuid.nullable().optional(),
});

export async function createOrder(input: z.input<typeof orderSchema>) {
  return runAction(async () => {
    const v = parse(orderSchema, input);
    if (!v.lines.some((l) => l.qty > 0)) throw new ActionError("Toutes les quantités sont à 0 : rien à commander.");
    const supabase = await db();
    const { data, error } = await supabase.rpc("cut_create_order", {
      p_lines: v.lines.filter((l) => l.qty > 0),
      p_kind: v.kind,
      p_ref: v.ref ?? "",
      p_arrival: v.arrival ?? undefined,
      p_planning: v.planningId ?? undefined,
    });
    check(error);
    refresh();
    return data as { id: string; number: string; supplier: string }[];
  });
}

export async function receiveOrder(id: string) {
  return runAction(async () => {
    const supabase = await db();
    const { data, error } = await supabase.rpc("cut_receive_order", { p_order: parse(uuid, id) });
    check(error);
    refresh();
    return data as { number: string };
  }, "Réception enregistrée : les barres sont entrées en stock.");
}

export async function cancelOrder(id: string) {
  return runAction(async () => {
    const supabase = await db();
    const { error } = await supabase.rpc("cut_cancel_order", { p_order: parse(uuid, id) });
    check(error);
    refresh();
  }, "Commande annulée.");
}

/* ---------------- Planning ---------------- */

export async function addPlanning(input: { week: string; machineId: string; qty: number }) {
  return runAction(async () => {
    const v = parse(z.object({ week: z.string().refine(isValidWeek, "Choisissez une semaine."), machineId: uuid, qty: z.number().int().min(1, "Quantité : 1 à 100.").max(100, "Quantité : 1 à 100.") }), input);
    const supabase = await db();
    const { data: me } = await supabase.auth.getUser();
    const { error } = await supabase.from("cut_planning").insert({ week: v.week, machine_id: v.machineId, qty: v.qty, created_by: me.user?.id });
    check(error);
    refresh();
  }, "Ajouté au planning.");
}

export async function deletePlanning(id: string) {
  return runAction(async () => {
    const supabase = await db();
    const { error } = await supabase.from("cut_planning").delete().eq("id", parse(uuid, id));
    check(error);
    refresh();
  }, "Ligne supprimée.");
}

export async function setPlanningNothing(id: string, nothing: boolean) {
  return runAction(async () => {
    const supabase = await db();
    const { error } = await supabase
      .from("cut_planning")
      .update({ status: nothing ? "nothing" : "todo" })
      .eq("id", parse(uuid, id))
      .in("status", nothing ? ["todo"] : ["nothing"]);
    check(error);
    refresh();
  });
}

/* ---------------- Stock ---------------- */

export async function adjustBruts(input: { sectionId: string; delta: number; reason: string }) {
  return runAction(async () => {
    const v = parse(z.object({ sectionId: uuid, delta: z.number().int().min(-1000).max(1000), reason: z.string().trim().max(120) }), input);
    if (v.delta === 0) throw new ActionError("Saisissez un nombre de barres.");
    const supabase = await db();
    const { error } = await supabase.rpc("cut_adjust_bruts", { p_section: v.sectionId, p_delta: v.delta, p_reason: v.reason });
    check(error);
    refresh();
  }, input.delta > 0 ? "Barres ajoutées au stock." : "Barres retirées du stock.");
}

/** Ajoute une ou plusieurs chutes ; `num` = numéro déjà écrit sur la chute (sinon numéro suivant). */
export async function addChutes(input: { sectionId: string; items: { length: number; num?: number | null }[] }) {
  return runAction(async () => {
    const v = parse(
      z.object({
        sectionId: uuid,
        items: z
          .array(z.object({ length: z.number().int().positive("Longueur invalide."), num: z.number().int().positive("Numéro invalide.").nullable().optional() }))
          .min(1, "Aucune chute à ajouter.")
          .max(500, "500 chutes maximum à la fois."),
      }),
      input,
    );
    const nums = v.items.map((i) => i.num).filter((n): n is number => n != null);
    if (new Set(nums).size !== nums.length) throw new ActionError("Un même numéro de chute est saisi deux fois.");
    const supabase = await db();
    const { data, error } = await supabase.rpc("cut_add_chutes", {
      p_section: v.sectionId,
      p_items: v.items.map((i) => (i.num ? { length: i.length, num: i.num } : { length: i.length })),
    });
    check(error);
    refresh();
    return { nums: data as number[] };
  });
}

export async function removeChute(id: string) {
  return runAction(async () => {
    const supabase = await db();
    const { error } = await supabase.from("cut_chutes").delete().eq("id", parse(uuid, id));
    check(error);
    refresh();
  }, "Chute retirée du stock.");
}

/* ---------------- Historique ---------------- */

export async function undoLastCut(operationId: string) {
  return runAction(async () => {
    const supabase = await db();
    const { error } = await supabase.rpc("cut_undo_last", { p_operation: parse(uuid, operationId) });
    check(error);
    refresh();
  }, "Découpe annulée : chutes et barres remises en stock.");
}

/* ---------------- Paramètres ---------------- */

const settingsSchema = z.object({
  barLength: z.number().int().min(100, "Barre brute : 100 à 12 000 mm.").max(12000, "Barre brute : 100 à 12 000 mm."),
  kerf: z.number().min(0, "Trait de scie : 0 à 50 mm.").max(50, "Trait de scie : 0 à 50 mm."),
  minKeep: z.number().int().min(0, "Chute mini : 0 à 12 000 mm.").max(12000, "Chute mini : 0 à 12 000 mm."),
  alertThreshold: z.number().int().min(0, "Alerte : 0 à 1 000 barres.").max(1000, "Alerte : 0 à 1 000 barres."),
  nextChuteNum: z.number().int().min(1, "Prochain numéro de chute : 1 ou plus.").max(9999999),
});

export async function saveCutSettings(input: z.input<typeof settingsSchema>) {
  return runAction(async () => {
    const v = parse(settingsSchema, input);
    const supabase = await db();
    const { error } = await supabase
      .from("cut_settings")
      .update({
        bar_length: v.barLength,
        kerf: Math.round(v.kerf * 10) / 10,
        min_keep: v.minKeep,
        alert_threshold: v.alertThreshold,
        next_chute_num: v.nextChuteNum,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    check(error);
    refresh();
  }, "Paramètres de coupe enregistrés.");
}

const sectionSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1, "Nom de la section obligatoire.").max(40),
  family: z.enum(["profile", "goulotte"]),
  minKeep: z.number().int().min(0).max(12000).nullable(),
  lotSize: z.number().int().min(1, "Lot d'achat : 1 à 500.").max(500, "Lot d'achat : 1 à 500."),
  barLength: z.number().int().min(100, "Longueur de barre : 100 à 12 000 mm.").max(12000, "Longueur de barre : 100 à 12 000 mm.").nullable(),
  alertThreshold: z.number().int().min(0, "Alerte : 0 à 1 000 barres.").max(1000, "Alerte : 0 à 1 000 barres.").nullable(),
  supplierId: uuid.nullable(),
  photoUrl,
  icon: z.enum(["square", "rect"]).nullable(),
  active: z.boolean(),
  supplierRef: z.string().trim().max(80),
  unitPrice: z.number().min(0, "Prix invalide.").max(100000, "Prix invalide."),
});

export async function saveSection(input: z.input<typeof sectionSchema>) {
  return runAction(async () => {
    const v = parse(sectionSchema, input);
    const supabase = await db();
    let id = v.id;
    const row = {
      name: v.name,
      family: v.family,
      min_keep: v.minKeep,
      lot_size: v.lotSize,
      bar_length: v.barLength,
      alert_threshold: v.alertThreshold,
      supplier_id: v.supplierId,
      photo_url: v.photoUrl,
      icon: v.icon,
      active: v.active,
    };
    if (id) {
      const { error } = await supabase.from("cut_sections").update(row).eq("id", id);
      check(error);
    } else {
      const { data: last } = await supabase.from("cut_sections").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
      const { data, error } = await supabase
        .from("cut_sections")
        .insert({ ...row, position: (last?.position ?? 0) + 10 })
        .select("id")
        .single();
      check(error);
      id = data!.id;
    }
    const { error } = await supabase.from("cut_section_prices").upsert({ section_id: id, supplier_ref: v.supplierRef, unit_price: Math.round(v.unitPrice * 100) / 100 });
    check(error);
    refresh();
  }, "Section enregistrée.");
}

export async function deleteSection(id: string) {
  return runAction(async () => {
    const supabase = await db();
    const { error } = await supabase.from("cut_sections").delete().eq("id", parse(uuid, id));
    if (error?.code === "23503") throw new ActionError("Cette section a un historique : désactivez-la plutôt que de la supprimer.");
    check(error);
    refresh();
  }, "Section supprimée.");
}

const machineSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1, "Nom de la machine obligatoire.").max(40),
  image: z.enum(["cp3", "cp3xl"]),
  photoUrl,
  active: z.boolean(),
  pieces: z
    .array(z.object({ sectionId: uuid, length: z.number().int().min(1, "Longueur invalide.").max(12000), qty: z.number().int().min(1, "Quantité : 1 à 100.").max(100) }))
    .max(200),
});

export async function saveMachine(input: z.input<typeof machineSchema>) {
  return runAction(async () => {
    const v = parse(machineSchema, input);
    const supabase = await db();
    let id = v.id;
    if (id) {
      const { error } = await supabase.from("cut_machines").update({ name: v.name, image: v.image, photo_url: v.photoUrl, active: v.active }).eq("id", id);
      check(error);
    } else {
      const { data: last } = await supabase.from("cut_machines").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
      const { data, error } = await supabase
        .from("cut_machines")
        .insert({ name: v.name, image: v.image, photo_url: v.photoUrl, active: v.active, position: (last?.position ?? 0) + 10 })
        .select("id")
        .single();
      check(error);
      id = data!.id;
    }
    const del = await supabase.from("cut_machine_pieces").delete().eq("machine_id", id);
    check(del.error);
    if (v.pieces.length) {
      const { error } = await supabase
        .from("cut_machine_pieces")
        .insert(v.pieces.map((p, i) => ({ machine_id: id!, section_id: p.sectionId, length: p.length, qty: p.qty, position: i + 1 })));
      check(error);
    }
    refresh();
  }, "Machine enregistrée.");
}

export async function deleteMachine(id: string) {
  return runAction(async () => {
    const supabase = await db();
    const { error } = await supabase.from("cut_machines").delete().eq("id", parse(uuid, id));
    if (error?.code === "23503") throw new ActionError("Cette machine est dans le planning : désactivez-la plutôt que de la supprimer.");
    check(error);
    refresh();
  }, "Machine supprimée.");
}

const orderSettingsSchema = z.object({
  contactName: z.string().trim().max(80),
  contactEmail: z.union([z.literal(""), z.string().trim().email("E-mail du contact invalide.").max(120)]),
  vat: z.number().min(0, "TVA : 0 à 100 %.").max(100, "TVA : 0 à 100 %."),
  deliveryAddress: z.string().trim().max(400),
  leadWeeks: z.number().int().min(0, "Délai : 0 à 12 semaines.").max(12, "Délai : 0 à 12 semaines."),
  lateDays: z.number().int().min(1, "Relance : 1 à 90 jours.").max(90, "Relance : 1 à 90 jours."),
  notes: z.string().trim().max(600, "Mentions : 600 caractères maximum."),
  orderPrefix: z.string().trim().toUpperCase().regex(/^[A-Z]{0,4}$/, "Préfixe : 0 à 4 lettres."),
  nextOrderNum: z.number().int().min(1, "Prochain numéro de bon : 1 ou plus.").max(9999999),
});

export async function saveOrderSettings(input: z.input<typeof orderSettingsSchema>) {
  return runAction(async () => {
    const v = parse(orderSettingsSchema, input);
    const supabase = await db();
    const { error } = await supabase
      .from("cut_order_settings")
      .update({
        contact_name: v.contactName,
        contact_email: v.contactEmail,
        vat: v.vat,
        delivery_address: v.deliveryAddress,
        lead_weeks: v.leadWeeks,
        late_days: v.lateDays,
        notes: v.notes,
        order_prefix: v.orderPrefix,
        next_order_num: v.nextOrderNum,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    check(error);
    refresh();
  }, "Réglages des bons de commande enregistrés.");
}

/* ---------------- Fournisseurs ---------------- */

const supplierSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1, "Nom du fournisseur obligatoire.").max(80),
  address: z.string().trim().max(400),
  contact: z.string().trim().max(200),
  paymentTerms: z.string().trim().max(120),
  active: z.boolean(),
});

export async function saveSupplier(input: z.input<typeof supplierSchema>) {
  return runAction(async () => {
    const v = parse(supplierSchema, input);
    const supabase = await db();
    const row = { name: v.name, address: v.address, contact: v.contact, payment_terms: v.paymentTerms, active: v.active };
    if (v.id) {
      const { error } = await supabase.from("cut_suppliers").update(row).eq("id", v.id);
      check(error);
    } else {
      const { data: last } = await supabase.from("cut_suppliers").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
      const { error } = await supabase.from("cut_suppliers").insert({ ...row, position: (last?.position ?? 0) + 10 });
      check(error);
    }
    refresh();
  }, "Fournisseur enregistré.");
}

/** Met un fournisseur en premier : il devient le fournisseur par défaut. */
export async function makeDefaultSupplier(id: string) {
  return runAction(async () => {
    const supabase = await db();
    const { data: first } = await supabase.from("cut_suppliers").select("position").order("position").limit(1).maybeSingle();
    const { error } = await supabase
      .from("cut_suppliers")
      .update({ position: (first?.position ?? 0) - 10, active: true })
      .eq("id", parse(uuid, id));
    check(error);
    refresh();
  }, "Fournisseur par défaut modifié.");
}

export async function deleteSupplier(id: string) {
  return runAction(async () => {
    const supabase = await db();
    const { error } = await supabase.from("cut_suppliers").delete().eq("id", parse(uuid, id));
    check(error);
    refresh();
  }, "Fournisseur supprimé : ses sections passent au fournisseur par défaut.");
}
