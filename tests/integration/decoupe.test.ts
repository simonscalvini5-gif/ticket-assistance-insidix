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
    const order = created.data as { id: string; number: string };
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

  it("le stock de barres ne peut pas devenir négatif", async () => {
    const before = await bruts(sectionId);
    const { error } = await methode.rpc("cut_adjust_bruts", { p_section: sectionId, p_delta: -(before + 1), p_reason: "Test" });
    expect(error).not.toBeNull();
    expect(await bruts(sectionId)).toBe(before);
  });
});
