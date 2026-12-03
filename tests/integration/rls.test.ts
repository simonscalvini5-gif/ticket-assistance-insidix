/**
 * Tests d'intégration de la sécurité (RLS) sur une base Supabase locale.
 * Prérequis : `npx supabase start` puis `npm run seed`.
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

describe("Sécurité par rôle (RLS)", () => {
  let operator: Awaited<ReturnType<typeof login>>;
  let otherOperator: Awaited<ReturnType<typeof login>>;
  let methode: Awaited<ReturnType<typeof login>>;
  let operatorId: string;
  let typeId: string;
  let critId: string;

  beforeAll(async () => {
    operator = await login(`julien.martin@${domain}`);
    otherOperator = await login(`sophie.bernard@${domain}`);
    methode = await login(`karim.benali@${domain}`);
    operatorId = (await operator.auth.getUser()).data.user!.id;
    typeId = (await admin.from("request_types").select("id").eq("code", "panne_machine").single()).data!.id;
    critId = (await admin.from("criticality_levels").select("id").eq("code", "moyenne").single()).data!.id;
  });

  it("un opérateur ne voit que ses propres tickets", async () => {
    const { data, error } = await operator.from("tickets").select("id, created_by");
    expect(error).toBeNull();
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((t) => t.created_by === operatorId)).toBe(true);
  });

  it("le Bureau Méthode voit tous les tickets", async () => {
    const { count: all } = await admin.from("tickets").select("id", { count: "exact", head: true });
    const { count } = await methode.from("tickets").select("id", { count: "exact", head: true });
    expect(count).toBe(all);
  });

  it("création : numéro TDM-AAAA-NNNN, statut « Nouveau » forcé, échéance calculée", async () => {
    const { data, error } = await operator
      .from("tickets")
      .insert({
        created_by: operatorId,
        request_type_id: typeId,
        criticality_id: critId,
        title: "Test RLS création",
        status: "cloture", // doit être ignoré
        resolved_at: new Date().toISOString(), // doit être ignoré
      })
      .select("id, number, status, resolved_at, due_at, created_at, created_by_name")
      .single();
    expect(error).toBeNull();
    expect(data!.number).toMatch(/^TDM-\d{4}-\d{4}$/);
    expect(data!.status).toBe("nouveau");
    expect(data!.resolved_at).toBeNull();
    expect(new Date(data!.due_at!).getTime() - new Date(data!.created_at).getTime()).toBe(48 * 3600_000);
    expect(data!.created_by_name).toBe("Julien Martin");

    // Un autre opérateur ne peut pas le voir
    const { data: hidden } = await otherOperator.from("tickets").select("id").eq("id", data!.id);
    expect(hidden).toEqual([]);

    // L'opérateur ne peut pas changer le statut
    const { data: updated } = await operator.from("tickets").update({ status: "en_cours" }).eq("id", data!.id).select();
    expect(updated ?? []).toEqual([]);
    const { data: unchanged } = await admin.from("tickets").select("status").eq("id", data!.id).single();
    expect(unchanged!.status).toBe("nouveau");

    // Il peut commenter son ticket ; l'auteur est imposé par la base
    const { data: comment, error: cErr } = await operator
      .from("ticket_comments")
      .insert({ ticket_id: data!.id, body: "Commentaire test", author_name: "Usurpateur" })
      .select("author_name, author_id")
      .single();
    expect(cErr).toBeNull();
    expect(comment!.author_name).toBe("Julien Martin");

    // Le Bureau Méthode prend en charge : horodatage et historique automatiques
    const { data: taken, error: tErr } = await methode
      .from("tickets")
      .update({ status: "pris_en_charge" })
      .eq("id", data!.id)
      .select("taken_at")
      .single();
    expect(tErr).toBeNull();
    expect(taken!.taken_at).not.toBeNull();

    const { data: events } = await methode.from("ticket_events").select("type, actor_name").eq("ticket_id", data!.id);
    expect(events!.map((e) => e.type)).toEqual(expect.arrayContaining(["created", "status_changed"]));
    expect(events!.find((e) => e.type === "status_changed")!.actor_name).toBe("Karim Benali");

    // Rejet sans motif interdit
    const { error: rejErr } = await methode.from("tickets").update({ status: "rejete" }).eq("id", data!.id);
    expect(rejErr).not.toBeNull();

    await admin.from("tickets").delete().eq("id", data!.id);
  });

  it("les paramètres sont protégés", async () => {
    const { error } = await operator.from("workshops").insert({ name: "Atelier pirate" });
    expect(error).not.toBeNull();
    // Karim (Bureau Méthode) n'a pas le droit « Paramètres »
    const { error: e2 } = await methode.from("workshops").insert({ name: "Atelier pirate" });
    expect(e2).not.toBeNull();
    // Les opérateurs ne lisent pas les modèles d'e-mails ni le journal
    const { data: tpl } = await operator.from("email_templates").select("key");
    expect(tpl).toEqual([]);
    const { data: logs } = await operator.from("audit_log").select("id");
    expect(logs).toEqual([]);
  });

  it("un opérateur ne peut pas se promouvoir administrateur", async () => {
    const { data } = await operator.from("profiles").update({ role: "admin" }).eq("id", operatorId).select();
    expect(data ?? []).toEqual([]);
    const { data: me } = await admin.from("profiles").select("role").eq("id", operatorId).single();
    expect(me!.role).toBe("operateur");
  });

  it("impossible de supprimer ou rétrograder le dernier administrateur", async () => {
    const { data: admins } = await admin.from("profiles").select("id").eq("role", "admin").eq("active", true);
    expect(admins!.length).toBeGreaterThanOrEqual(1);
    // On désactive temporairement tous les admins sauf un, puis on tente de rétrograder le dernier
    const [last, ...others] = admins!;
    if (others.length) await admin.from("profiles").update({ active: false }).in("id", others.map((a) => a.id));
    const { error } = await admin.from("profiles").update({ role: "methode" }).eq("id", last.id);
    expect(error?.message).toMatch(/administrateur/);
    const { error: delErr } = await admin.auth.admin.deleteUser(last.id);
    expect(delErr).not.toBeNull();
    if (others.length) await admin.from("profiles").update({ active: true }).in("id", others.map((a) => a.id));
  });

  it("indicateurs Méthodes : lecture et saisie réservées au Bureau Méthode", async () => {
    const { data: opDocs } = await operator.from("method_documents").select("id");
    expect(opDocs).toEqual([]);
    const { data: machine } = await admin.from("machines").select("id").limit(1).single();
    const { error: opErr } = await operator.from("nonconformities").insert({ machine_id: machine!.id, created_on: "2026-11-02" });
    expect(opErr).not.toBeNull();
    const { data: nc, error } = await methode.from("nonconformities").insert({ machine_id: machine!.id, created_on: "2026-11-02" }).select("number, created_by").single();
    expect(error).toBeNull();
    expect(nc!.number).toMatch(/^NC-2026-\d{3}$/);
    expect(nc!.created_by).not.toBeNull();
    const { data: ctrl, error: e2 } = await methode
      .from("quality_controls")
      .insert({ machine_id: machine!.id, controlled: 10, anomalies: { a: 2, b: 1 } })
      .select("id, anomalies_total")
      .single();
    expect(e2).toBeNull();
    expect(ctrl!.anomalies_total).toBe(3);
    await admin.from("quality_controls").delete().eq("id", ctrl!.id);
    await admin.from("nonconformities").delete().eq("number", nc!.number);
  });

  it("espace Méthode : un opérateur ne peut jamais obtenir ses droits", async () => {
    // Seul le droit de créer des tickets est accordé à un opérateur
    const { data: canCreate } = await operator.rpc("has_permission", { perm: "create_ticket" });
    expect(canCreate).toBe(true);
    for (const perm of ["view_all_tickets", "view_dashboard", "manage_indicators", "export_data", "access_settings"]) {
      const { data } = await operator.rpc("has_permission", { perm });
      expect(data, perm).toBe(false);
    }
    const { data: methodeCan } = await methode.rpc("has_permission", { perm: "view_dashboard" });
    expect(methodeCan).toBe(true);

    // La matrice des rôles refuse d'accorder un droit Méthode aux opérateurs, même avec la clé de service
    const { error: matrixErr } = await admin
      .from("role_permissions")
      .upsert({ role: "operateur", permission: "view_dashboard", allowed: true });
    expect(matrixErr).not.toBeNull();

    // Le droit « Paramètres » individuel est retiré automatiquement à un opérateur
    await admin.from("profiles").update({ can_manage_settings: true }).eq("id", operatorId);
    const { data: me } = await admin.from("profiles").select("can_manage_settings").eq("id", operatorId).single();
    expect(me!.can_manage_settings).toBe(false);
    const { data: settings } = await operator.from("email_templates").select("key");
    expect(settings).toEqual([]);
  });

  it("l'apparence est lisible sans être connecté, pas le reste", async () => {
    const anonClient = createClient<Database>(url, anon, { auth: { persistSession: false } });
    const { data } = await anonClient.from("app_settings").select("key");
    expect(data!.map((r) => r.key)).toEqual(["appearance"]);
    const { data: tickets } = await anonClient.from("tickets").select("id");
    expect(tickets).toEqual([]);
  });
});
