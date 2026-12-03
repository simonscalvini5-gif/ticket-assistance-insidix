import { newBarsBySection, optimise, roundLot, machinePieces, type CutParams, type StockChute } from "./optimise";

export type PlanRowInput = { id: string; week: string; machineId: string; qty: number; status: "todo" | "ordered" | "nothing" };
export type MachinePieces = Record<string, { sectionId: string; length: number; qty: number }[]>;

export type PlanRowResult = {
  id: string;
  future: boolean;
  /** Barres neuves nécessaires sans utiliser de chutes */
  need: Record<string, number>;
  /** Barres neuves nécessaires avec les chutes actuelles (réparties sur les fabrications les plus proches) */
  withChutes: Record<string, number>;
  /** Barres à acheter (arrondies au lot), estimation du jour */
  buy: Record<string, number>;
};

/**
 * Barres à acheter pour chaque ligne du planning : le stock actuel (chutes, barres en stock et commandes
 * pas encore reçues) sert d'abord les fabrications les plus proches. Une ligne déjà commandée consomme
 * le stock mais n'a plus rien à acheter.
 */
export function computePlanning(opts: {
  rows: PlanRowInput[];
  machines: MachinePieces;
  chutes: StockChute[];
  bruts: Record<string, number>;
  pending: Record<string, number>;
  lots: Record<string, number>;
  sectionOrder: string[];
  params: CutParams;
  thisWeek: string;
  timeLimitMs?: number;
}): PlanRowResult[] {
  const { rows, machines, sectionOrder, params, thisWeek } = opts;
  const left: Record<string, number> = {};
  for (const id of sectionOrder) left[id] = (opts.bruts[id] ?? 0) + (opts.pending[id] ?? 0);
  let pool = opts.chutes.slice();
  const limit = { timeLimitMs: opts.timeLimitMs ?? 150 };

  return rows
    .slice()
    .sort((a, b) => (a.week < b.week ? -1 : a.week > b.week ? 1 : 0))
    .map((r) => {
      const pieces = machinePieces([{ pieces: machines[r.machineId] ?? [], count: r.qty }]);
      const need = newBarsBySection(optimise(pieces, false, sectionOrder, params, limit));
      const future = r.week >= thisWeek;
      const withChutes: Record<string, number> = {};
      const buy: Record<string, number> = {};
      if (future) {
        const bars = optimise(pieces, pool, sectionOrder, params, limit);
        const used = new Set(bars.filter((b) => b.source === "chute").map((b) => b.chuteId));
        pool = pool.filter((c) => !used.has(c.id));
        Object.assign(withChutes, newBarsBySection(bars));
        for (const sid of Object.keys(withChutes)) {
          const n = withChutes[sid];
          const take = Math.min(left[sid] ?? 0, n);
          left[sid] = (left[sid] ?? 0) - take;
          const miss = n - take;
          if (miss > 0 && r.status === "todo") {
            buy[sid] = roundLot(miss, opts.lots[sid] ?? 1);
            left[sid] += buy[sid] - miss;
          }
        }
      }
      return { id: r.id, future, need, withChutes, buy };
    });
}
