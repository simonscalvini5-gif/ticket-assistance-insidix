import { describe, expect, it } from "vitest";
import { findChute, optimise, remainderOf, roundLot, summarise, usedLength, type StockChute } from "@/lib/decoupe/optimise";
import { computePlanning } from "@/lib/decoupe/planning";
import { addWeeks, isoWeek, weekLabel, weekMonday } from "@/lib/decoupe/weeks";

const P = { barLength: 2000, kerf: 5 };
const S = "s40x60";

describe("Découpe : longueurs", () => {
  it("compte le trait de scie seulement s'il reste de la matière", () => {
    expect(usedLength([850], 2000, 5)).toBe(855);
    expect(usedLength([1000, 995], 2000, 5)).toBe(2000);
    expect(remainderOf([850, 760], 2000, 5)).toBe(380);
    expect(remainderOf([2000], 2000, 5)).toBe(0);
    expect(remainderOf([100], 2000, 2.5)).toBe(1897);
  });

  it("choisit la plus courte chute qui suffit", () => {
    const stock: StockChute[] = [
      { id: "a", num: 1, sectionId: S, length: 1200 },
      { id: "b", num: 2, sectionId: S, length: 700 },
      { id: "c", num: 3, sectionId: "autre", length: 650 },
    ];
    expect(findChute(stock, S, 650)?.num).toBe(2);
    expect(findChute(stock, S, 1300)).toBeNull();
  });

  it("arrondit au lot supérieur", () => {
    expect(roundLot(3, 1)).toBe(3);
    expect(roundLot(3, 5)).toBe(5);
    expect(roundLot(0, 5)).toBe(0);
  });
});

describe("Découpe : optimisation", () => {
  it("utilise d'abord les chutes du stock, puis le moins de barres neuves", () => {
    const stock: StockChute[] = [
      { id: "a", num: 1, sectionId: S, length: 900 },
      { id: "b", num: 2, sectionId: S, length: 1500 },
    ];
    const pieces = [850, 760, 610, 610, 500].map((length) => ({ sectionId: S, length }));
    const bars = optimise(pieces, stock, [S], P);
    const all = bars.flatMap((b) => b.pieces).sort((a, b) => a - b);
    expect(all).toEqual([500, 610, 610, 760, 850]);
    for (const b of bars) {
      const need = b.pieces.reduce((s, x) => s + x, 0) + P.kerf * (b.pieces.length - 1);
      expect(need).toBeLessThanOrEqual(b.length);
    }
    expect(bars.filter((b) => b.source === "barre").length).toBe(1);
    // à nombre de barres neuves égal, la plus petite longueur de chutes est utilisée : la 900 reste en stock
    expect(bars.filter((b) => b.source === "chute").map((b) => b.num)).toEqual([2]);
  });

  it("sans stock : nombre minimal de barres neuves (CP3XLV2, 40x80)", () => {
    const list = [
      [400, 4], [610, 1], [1085, 1], [1855, 1], [275, 1], [1220, 4], [1140, 1], [2000, 2], [1050, 2],
    ] as const;
    const pieces = list.flatMap(([length, qty]) => Array.from({ length: qty }, () => ({ sectionId: S, length })));
    const bars = optimise(pieces, false, [S], P);
    // 2000 ×2 et 1855 seules ; 1220 ×4 avec 610 / 400 / 400 / 400 + 275 ; 1140, 1085, 1050 ×2 seules
    expect(bars.length).toBe(11);
    const s = summarise(bars, P.kerf, () => 275);
    expect(s.pieces).toBe(pieces.length);
    expect(s.newBars).toBe(bars.length);
  });

  it("garde les sections séparées et dans l'ordre demandé", () => {
    const pieces = [
      { sectionId: "b", length: 500 },
      { sectionId: "a", length: 500 },
    ];
    const bars = optimise(pieces, false, ["a", "b"], P);
    expect(bars.map((b) => b.sectionId)).toEqual(["a", "b"]);
  });
});

describe("Découpe : semaines et planning", () => {
  it("calcule les semaines ISO", () => {
    expect(isoWeek(new Date(2026, 0, 1))).toBe("2026-W01");
    expect(isoWeek(new Date(2026, 11, 3))).toBe("2026-W49");
    expect(addWeeks("2026-W52", 2)).toBe("2027-W01");
    expect(weekMonday("2026-W49").toISOString().slice(0, 10)).toBe("2026-11-30");
    expect(weekLabel("2026-W09")).toBe("S9 2026");
  });

  it("le stock couvre d'abord la fabrication la plus proche", () => {
    const machines = { m: [{ sectionId: S, length: 1900, qty: 1 }] };
    const res = computePlanning({
      rows: [
        { id: "late", week: "2026-W52", machineId: "m", qty: 1, status: "todo" },
        { id: "soon", week: "2026-W50", machineId: "m", qty: 2, status: "todo" },
      ],
      machines,
      chutes: [],
      bruts: { [S]: 1 },
      pending: {},
      lots: { [S]: 1 },
      sectionOrder: [S],
      params: P,
      thisWeek: "2026-W49",
    });
    const soon = res.find((r) => r.id === "soon")!;
    const late = res.find((r) => r.id === "late")!;
    expect(soon.need[S]).toBe(2);
    expect(soon.buy[S]).toBe(1);
    expect(late.buy[S]).toBe(1);
  });
});
