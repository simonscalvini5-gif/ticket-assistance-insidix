/**
 * Tests d'intégration de la découpe (droits et fonctions de stock) sur une base Supabase locale.
 * Les appels passent par l'API (PostgREST), comme dans l'application.
 * Lancement : `npm run test:integration`
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../../src/lib/supabase/database.types";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const password = process.env.SEED_DEFAULT_PASSWORD || "Tdm-Demo-2026!";
const domain = process.env.SEED_TEST_EMAIL_DOMAIN || "example.com";

const admin = createClient<Database>(url, service, { auth: { persistSession: false } });

async function login(email: string) {
  const c = createClient<Database>(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email}: ${error.message}`);
  return c;
}

const bruts = async (id: string) => (await admin.from("cut_sections").select("brut_qty").eq("id", id).single()).data!.brut_qty;

describe("Découpe : droits et stock", () => {
  let operator: Awaited<ReturnType<typeof login>>;
  let methode: Awaited<ReturnType<typeof login>>;
  let sectionId: string;

  beforeAll(async () => {
    operator = await login(`julien.martin@${domain}`);
    methode = await login(`karim.benali@${domain}`);
    sectionId = (await admin.from("cut_sections").select("id").eq("name", "Goulotte 40x60").single()).data!.id;
    // Assez de barres pour les tests
    if ((await bruts(sectionId)) < 3) {
      const { error } = await methode.rpc("cut_adjust_bruts", { p_section: sectionId, p_delta: 3, p_reason: "Test" });
      expect(error).toBeNull();
    }
  });

  it("un opérateur lit sections et chutes, mais ni prix, ni commandes, ni planning", async () => {
    expect((await operator.from("cut_sections").select("id")).data!.length).toBeGreaterThan(0);
    expect((await operator.from("cut_chutes").select("id")).error).toBeNull();
    expect((await operator.from("cut_section_prices").select("section_id")).data).toEqual([]);
    expect((await operator.from("cut_orders").select("id")).data).toEqual([]);
    expect((await operator.from("cut_planning").select("id")).data).toEqual([]);
  });

  it("un opérateur ne peut pas modifier le stock directement", async () => {
    const before = await bruts(sectionId);
    await operator.from("cut_sections").update({ brut_qty: 999 }).eq("id", sectionId);
    expect(await bruts(sectionId)).toBe(before);
    const adj = await operator.rpc("cut_adjust_bruts", { p_section: sectionId, p_delta: 5, p_reason: "x" });
    expect(adj.error).not.toBeNull();
    const order = await operator.rpc("cut_create_order", { p_lines: [{ section_id: sectionId, qty: 1 }], p_kind: "immediate" });
    expect(order.error).not.toBeNull();
  });

  it("le Bureau Méthode non plus ne contourne pas les fonctions de stock", async () => {
    const before = await bruts(sectionId);
    await methode.from("cut_sections").update({ brut_qty: before + 50 }).eq("id", sectionId);
    expect(await bruts(sectionId)).toBe(before);
  });

  it("découpe dans une barre neuve : barre déduite, reste numéroté, puis annulation", async () => {
    const before = await bruts(sectionId);
    const { data, error } = await operator.rpc("cut_apply_plan", {
      p_bars: [{ section_id: sectionId, source: "barre", pieces: [700, 600] }],
      p_kind: "cut",
    });
    expect(error).toBeNull();
    const res = data as { operation_id: string; kept: (number | null)[] };
    expect(await bruts(sectionId)).toBe(before - 1);
    expect(res.kept[0]).toEqual(expect.any(Number));
    const kept = await admin.from("cut_chutes").select("length").eq("num", res.kept[0]!).single();
    expect(kept.data!.length).toBe(2000 - 700 - 600 - 2 * 5);

    // L'opérateur ne peut pas annuler ; le Bureau Méthode oui
    expect((await operator.rpc("cut_undo_last", { p_operation: res.operation_id })).error).not.toBeNull();
    expect((await methode.rpc("cut_undo_last", { p_operation: res.operation_id })).error).toBeNull();
    expect(await bruts(sectionId)).toBe(before);
    expect((await admin.from("cut_chutes").select("id").eq("num", res.kept[0]!)).data).toEqual([]);
  });

  it("refuse une découpe sans barre en stock", async () => {
    const before = await bruts(sectionId);
    const { error } = await operator.rpc("cut_apply_plan", {
      p_bars: Array.from({ length: before + 1 }, () => ({ section_id: sectionId, source: "barre", pieces: [500] })),
      p_kind: "plan",
    });
    expect(error?.message).toMatch(/barre|stock/i);
    expect(await bruts(sectionId)).toBe(before);
  });

  it("bon de commande : création numérotée, réception = entrée en stock", async () => {
    const before = await bruts(sectionId);
    const created = await methode.rpc("cut_create_order", {
      p_lines: [{ section_id: sectionId, qty: 2 }],
      p_kind: "immediate",
      p_ref: "Test intégration",
    });
    expect(created.error).toBeNull();
    const list = created.data as { id: string; number: string; supplier: string }[];
    expect(list).toHaveLength(1);
    const order = list[0];
    expect(order.number).toMatch(/^[A-Z]{0,4}\d{5}$/);
    const lines = await methode.from("cut_order_lines").select("qty, section_name").eq("order_id", order.id);
    expect(lines.data).toEqual([{ qty: 2, section_name: "Goulotte 40x60" }]);

    expect((await methode.rpc("cut_receive_order", { p_order: order.id })).error).toBeNull();
    expect(await bruts(sectionId)).toBe(before + 2);
    // Une deuxième réception est refusée
    expect((await methode.rpc("cut_receive_order", { p_order: order.id })).error).not.toBeNull();
    expect(await bruts(sectionId)).toBe(before + 2);

    // Remise en état
    expect((await methode.rpc("cut_adjust_bruts", { p_section: sectionId, p_delta: -2, p_reason: "Test" })).error).toBeNull();
  });

  it("un bon par fournisseur quand les sections ont des fournisseurs différents", async () => {
    const sup = await admin.from("cut_suppliers").insert({ name: "Fournisseur Test Intégration", payment_terms: "45 jours", position: 10000 }).select("id").single();
    expect(sup.error).toBeNull();
    const other = (await admin.from("cut_sections").select("id, supplier_id").eq("name", "Goulotte 40x80").single()).data!;
    await admin.from("cut_sections").update({ supplier_id: sup.data!.id }).eq("id", other.id);
    try {
      const created = await methode.rpc("cut_create_order", {
        p_lines: [
          { section_id: sectionId, qty: 1 },
          { section_id: other.id, qty: 3 },
        ],
        p_kind: "immediate",
      });
      expect(created.error).toBeNull();
      const list = created.data as { id: string; number: string; supplier: string }[];
      expect(list).toHaveLength(2);
      expect(new Set(list.map((o) => o.number)).size).toBe(2);
      const mine = list.find((o) => o.supplier === "Fournisseur Test Intégration")!;
      const bon = (await methode.from("cut_orders").select("supplier_name, payment_terms").eq("id", mine.id).single()).data!;
      expect(bon).toEqual({ supplier_name: "Fournisseur Test Intégration", payment_terms: "45 jours" });
      expect((await methode.from("cut_order_lines").select("qty, section_name").eq("order_id", mine.id)).data).toEqual([{ qty: 3, section_name: "Goulotte 40x80" }]);
      // Annulation : rien n'entre en stock
      for (const o of list) expect((await methode.rpc("cut_cancel_order", { p_order: o.id })).error).toBeNull();
      expect((await methode.rpc("cut_receive_order", { p_order: list[0].id })).error).not.toBeNull();
    } finally {
      await admin.from("cut_sections").update({ supplier_id: other.supplier_id }).eq("id", other.id);
      await admin.from("cut_orders").update({ supplier_id: null }).eq("supplier_id", sup.data!.id);
      await admin.from("cut_suppliers").delete().eq("id", sup.data!.id);
    }
  });

  it("ajout de chutes existantes : numéro repris ou attribué, doublon et longueur refusés", async () => {
    const maxNum = (await admin.from("cut_settings").select("next_chute_num").single()).data!.next_chute_num;
    const wanted = maxNum + 100;
    expect((await operator.rpc("cut_add_chutes", { p_section: sectionId, p_items: [{ length: 500 }] })).error).not.toBeNull();

    const res = await methode.rpc("cut_add_chutes", { p_section: sectionId, p_items: [{ length: 1200, num: wanted }, { length: 640 }] });
    expect(res.error).toBeNull();
    const nums = res.data as number[];
    expect(nums[0]).toBe(wanted);
    expect(nums[1]).toBe(wanted + 1); // la numérotation continue après le numéro repris
    try {
      const dup = await methode.rpc("cut_add_chutes", { p_section: sectionId, p_items: [{ length: 300, num: wanted }] });
      expect(dup.error?.message).toMatch(/déjà en stock/);
      // Liste mélangée : le numéro automatique ne prend pas un numéro écrit plus bas dans la liste
      const mixed = await methode.rpc("cut_add_chutes", { p_section: sectionId, p_items: [{ length: 700 }, { length: 800, num: wanted + 2 }] });
      expect(mixed.error).toBeNull();
      expect(mixed.data).toEqual([wanted + 3, wanted + 2]);
      nums.push(...(mixed.data as number[]));
      const twice = await methode.rpc("cut_add_chutes", { p_section: sectionId, p_items: [{ length: 300, num: wanted + 50 }, { length: 310, num: wanted + 50 }] });
      expect(twice.error?.message).toMatch(/deux fois/);
      const tooLong = await methode.rpc("cut_add_chutes", { p_section: sectionId, p_items: [{ length: 2001 }] });
      expect(tooLong.error?.message).toMatch(/Longueur invalide/);
      // Tout ou rien : la ligne valide n'est pas ajoutée si une autre est refusée
      const before = (await admin.from("cut_chutes").select("id")).data!.length;
      await methode.rpc("cut_add_chutes", { p_section: sectionId, p_items: [{ length: 400 }, { length: 0 }] });
      expect((await admin.from("cut_chutes").select("id")).data!.length).toBe(before);
    } finally {
      await admin.from("cut_chutes").delete().in("num", nums);
      await admin.from("cut_settings").update({ next_chute_num: maxNum }).eq("id", 1);
    }
  });

  it("longueur de barre propre à une section : utilisée pour la découpe", async () => {
    // Refusée tant que la section utilise la longueur générale (2000 mm)
    const refused = await operator.rpc("cut_apply_plan", { p_bars: [{ section_id: sectionId, source: "barre", pieces: [2500] }], p_kind: "cut" });
    expect(refused.error).not.toBeNull();

    expect((await methode.from("cut_sections").update({ bar_length: 3000 }).eq("id", sectionId)).error).toBeNull();
    try {
      const before = await bruts(sectionId);
      const { data, error } = await operator.rpc("cut_apply_plan", { p_bars: [{ section_id: sectionId, source: "barre", pieces: [2500] }], p_kind: "cut" });
      expect(error).toBeNull();
      const res = data as { operation_id: string; kept: (number | null)[] };
      const kept = await admin.from("cut_chutes").select("length").eq("num", res.kept[0]!).single();
      expect(kept.data!.length).toBe(3000 - 2500 - 5);
      expect((await methode.rpc("cut_undo_last", { p_operation: res.operation_id })).error).toBeNull();
      expect(await bruts(sectionId)).toBe(before);
    } finally {
      await methode.from("cut_sections").update({ bar_length: null }).eq("id", sectionId);
    }
  });

  it("icône de section : carré, rectangle ou automatique, réglée par le Bureau Méthode seulement", async () => {
    try {
      expect((await methode.from("cut_sections").update({ icon: "square" }).eq("id", sectionId)).error).toBeNull();
      expect((await admin.from("cut_sections").select("icon").eq("id", sectionId).single()).data!.icon).toBe("square");
      // Valeur inconnue refusée par la base
      const bad = await methode.from("cut_sections").update({ icon: "rond" as "square" }).eq("id", sectionId);
      expect(bad.error).not.toBeNull();
      // L'opérateur ne peut pas changer l'icône
      await operator.from("cut_sections").update({ icon: "rect" }).eq("id", sectionId);
      expect((await admin.from("cut_sections").select("icon").eq("id", sectionId).single()).data!.icon).toBe("square");
    } finally {
      await methode.from("cut_sections").update({ icon: null }).eq("id", sectionId);
    }
  });

  it("le stock de barres ne peut pas devenir négatif", async () => {
    const before = await bruts(sectionId);
    const { error } = await methode.rpc("cut_adjust_bruts", { p_section: sectionId, p_delta: -(before + 1), p_reason: "Test" });
    expect(error).not.toBeNull();
    expect(await bruts(sectionId)).toBe(before);
  });
});
