import { describe, expect, it } from "vitest";
import { computeKpis, resolveRange, timelineSeries, topRecurring, type DashTicket } from "@/lib/dashboard/compute";

const H = 3600_000;
const now = new Date("2026-12-02T12:00:00Z");
const crit = { id: "c1", label: "Critique", color: "#dc2626", position: 1 };
const low = { id: "c4", label: "Basse", color: "#16a34a", position: 4 };
const panne = { id: "t1", label: "Panne", color: "#e11d48", is_suggestion: false };
const idee = { id: "t2", label: "Suggestion", color: "#16a34a", is_suggestion: true };
const presse = { id: "m1", name: "Presse 3" };

function t(p: Partial<DashTicket>): DashTicket {
  return {
    id: Math.random().toString(),
    number: "TDM-2026-0001",
    title: "x",
    status: "nouveau",
    created_at: new Date(now.getTime() - 48 * H).toISOString(),
    taken_at: null,
    resolved_at: null,
    due_at: null,
    downtime_minutes: 0,
    parts_scrapped: 0,
    parts_impacted: 0,
    production_stopped: false,
    request_type: panne,
    criticality: low,
    workshop: null,
    workstation: null,
    machine: null,
    ...p,
  };
}

describe("KPI du dashboard", () => {
  const r = resolveRange("30j", {}, now);
  const created = new Date(now.getTime() - 10 * H);
  const tickets = [
    // résolu dans les délais : prise en charge 30 min, résolution 1 h
    t({ status: "resolu", created_at: created.toISOString(), taken_at: new Date(created.getTime() + 0.5 * H).toISOString(), resolved_at: new Date(created.getTime() + H).toISOString(), due_at: new Date(created.getTime() + 4 * H).toISOString(), downtime_minutes: 30, machine: presse }),
    // résolu hors délai : prise en charge 1 h 30, résolution 3 h
    t({ status: "cloture", created_at: created.toISOString(), taken_at: new Date(created.getTime() + 1.5 * H).toISOString(), resolved_at: new Date(created.getTime() + 3 * H).toISOString(), due_at: new Date(created.getTime() + 1 * H).toISOString(), downtime_minutes: 90, parts_scrapped: 5, machine: presse }),
    t({ status: "nouveau", criticality: crit, request_type: idee }),
  ];
  const open = tickets.filter((x) => x.status === "nouveau");
  const k = computeKpis(tickets, open, r, "c1");

  it("compte les ouverts et les critiques", () => {
    expect(k.open).toBe(1);
    expect(k.critical_open).toBe(1);
  });
  it("calcule les délais moyens en minutes", () => {
    expect(k.avg_take).toBe(60);
    expect(k.avg_resolution).toBe(120);
  });
  it("calcule le % de respect des délais", () => {
    expect(k.on_time_rate).toBe(50);
  });
  it("cumule temps d'arrêt, rebuts et suggestions", () => {
    expect(k.downtime).toBe(120);
    expect(k.scrapped).toBe(5);
    expect(k.suggestions).toBe(1);
    expect(k.created).toBe(3);
    expect(k.resolved).toBe(2);
  });
  it("détecte les problèmes récurrents (même machine + même type)", () => {
    const top = topRecurring(tickets);
    expect(top).toHaveLength(1);
    expect(top[0]).toMatchObject({ place: "Presse 3", count: 2, downtime: 120 });
  });
  it("découpe la période en semaines", () => {
    const { granularity, rows } = timelineSeries(tickets, r);
    expect(granularity).toBe("semaine");
    expect(rows.reduce((s, x) => s + x.crees, 0)).toBe(3);
    expect(rows.reduce((s, x) => s + x.resolus, 0)).toBe(2);
  });
  it("passe au mois au-delà de 4 mois", () => {
    const { granularity } = timelineSeries([], resolveRange("12m", {}, now));
    expect(granularity).toBe("mois");
  });
});
