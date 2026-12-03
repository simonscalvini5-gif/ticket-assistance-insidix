/**
 * Optimisation des découpes (repris de l'outil Gestion-Chute, profilés Elcom et goulottes).
 *
 * Pour chaque section :
 *  1. placement rapide : pièces de la plus longue à la plus courte, chacune là où elle laisse le moins de reste
 *     (barres déjà entamées d'abord, puis la plus petite chute du stock qui convient, sinon une barre neuve) ;
 *  2. chaque barre neuve, puis chaque chute utilisée, est remplacée si possible par une chute plus courte du stock ;
 *  3. recherche exacte, limitée en temps : d'abord le moins de barres neuves, puis les plus petites chutes
 *     (on garde les grandes chutes pour les grandes pièces).
 * Le trait de scie n'est compté que s'il reste de la matière après la coupe.
 */

/** `barLengths` : longueur d'une barre neuve par section (sinon `barLength`). */
export type CutParams = { barLength: number; kerf: number; barLengths?: Record<string, number> };

/** Longueur d'une barre neuve pour une section. */
export const barLengthOf = (params: CutParams, sectionId: string) => params.barLengths?.[sectionId] ?? params.barLength;
export type Piece = { sectionId: string; length: number };
export type StockChute = { id: string; num: number; sectionId: string; length: number };
export type Bar = {
  sectionId: string;
  source: "chute" | "barre";
  chuteId?: string;
  num?: number;
  length: number;
  pieces: number[];
};

/** Position atteinte dans la barre après une série de coupes (trait de scie compris). */
export function usedLength(pieces: number[], total: number, kerf: number) {
  let pos = 0;
  for (const len of pieces) {
    pos += len;
    if (pos < total) pos = Math.min(total, pos + kerf);
  }
  return pos;
}

/** Reste après les coupes, arrondi au millimètre inférieur (comme en base). */
export function remainderOf(pieces: number[], total: number, kerf: number) {
  return Math.max(0, Math.floor(total - usedLength(pieces, total, kerf)));
}

export function fitsIn(pieces: number[], len: number, total: number, kerf: number) {
  return usedLength(pieces, total, kerf) + len <= total;
}

/** La plus courte chute qui suffit (on garde les grandes pour les grandes pièces). */
export function findChute(stock: StockChute[], sectionId: string, length: number) {
  return (
    stock
      .filter((c) => c.sectionId === sectionId && c.length >= length)
      .sort((a, b) => a.length - b.length || a.num - b.num)[0] ?? null
  );
}

type Options = { timeLimitMs?: number; nodeLimit?: number };

/**
 * Calcule le plan de découpe.
 * @param stock chutes utilisables, ou `false` pour ne compter que des barres neuves
 * @param sectionOrder ordre d'affichage des sections
 */
export function optimise(pieces: Piece[], stock: StockChute[] | false, sectionOrder: string[], params: CutParams, opts: Options = {}): Bar[] {
  const bars: Bar[] = [];
  const order = [...sectionOrder, ...[...new Set(pieces.map((p) => p.sectionId))].filter((id) => !sectionOrder.includes(id))];
  const { kerf } = params;

  for (const sectionId of order) {
    const barLength = barLengthOf(params, sectionId);
    const list = pieces
      .filter((p) => p.sectionId === sectionId)
      .map((p) => p.length)
      .sort((a, b) => b - a);
    if (!list.length) continue;
    const pool = stock === false ? [] : stock.filter((c) => c.sectionId === sectionId).sort((a, b) => a.length - b.length || a.num - b.num);
    const byId = new Map(pool.map((c) => [c.id, c]));
    const free = pool.slice();
    const open: Bar[] = [];

    for (const len of list) {
      let best: Bar | null = null;
      let bestRest = Infinity;
      for (const b of open) {
        if (!fitsIn(b.pieces, len, b.length, kerf)) continue;
        const rest = b.length - usedLength([...b.pieces, len], b.length, kerf);
        if (rest < bestRest) {
          best = b;
          bestRest = rest;
        }
      }
      if (!best) {
        const i = free.findIndex((c) => c.length >= len);
        if (i >= 0) {
          const c = free.splice(i, 1)[0];
          best = { sectionId, source: "chute", chuteId: c.id, num: c.num, length: c.length, pieces: [] };
        } else {
          best = { sectionId, source: "barre", length: barLength, pieces: [] };
        }
        open.push(best);
      }
      best.pieces.push(len);
    }

    // Remplacement par une chute plus courte quand c'est possible
    const improve = open
      .slice()
      .sort((a, b) => (a.source === "barre" ? 0 : 1) - (b.source === "barre" ? 0 : 1) || b.length - a.length);
    for (const b of improve) {
      const need = b.pieces.reduce((s, x) => s + x, 0) + kerf * (b.pieces.length - 1);
      const i = free.findIndex((c) => c.length < b.length && c.length >= need);
      if (i < 0) continue;
      const c = free.splice(i, 1)[0];
      if (b.source === "chute" && b.chuteId) {
        const old = byId.get(b.chuteId);
        if (old) free.push(old);
      }
      free.sort((x, y) => x.length - y.length || x.num - y.num);
      Object.assign(b, { source: "chute", chuteId: c.id, num: c.num, length: c.length });
    }

    const exact = exactPack(sectionId, list, pool, open, params, opts);
    const result = exact ?? open;
    result.sort((a, b) => (a.source === "chute" ? 0 : 1) - (b.source === "chute" ? 0 : 1) || a.length - b.length);
    bars.push(...result);
  }
  return bars;
}

/** Recherche exacte (séparation et évaluation) ; ne renvoie un plan que s'il est strictement meilleur. */
function exactPack(sectionId: string, lengths: number[], stock: StockChute[], greedy: Bar[], params: CutParams, opts: Options): Bar[] | null {
  const k = params.kerf;
  const L = barLengthOf(params, sectionId);
  const limitMs = opts.timeLimitMs ?? 700;
  const nodeLimit = opts.nodeLimit ?? 400000;
  let bestNew = greedy.filter((b) => b.source === "barre").length;
  let bestCh = greedy.filter((b) => b.source === "chute").reduce((s, b) => s + b.length, 0);
  const items = lengths.slice().sort((a, b) => b - a);
  const size = items.map((x) => x + k);
  const suffix = new Array<number>(items.length + 1).fill(0);
  for (let i = items.length - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + size[i];
  type Slot = { c: StockChute; rem: number; used: boolean; items: number[] };
  const ch: Slot[] = stock
    .slice()
    .sort((a, b) => a.length - b.length)
    .map((c) => ({ c, rem: c.length + k, used: false, items: [] }));
  const nb: { rem: number; items: number[] }[] = [];
  let newCnt = 0;
  let chUsed = 0;
  let best: Bar[] | null = null;
  let nodes = 0;
  const t0 = Date.now();
  const freeCap = () => ch.reduce((s, b) => s + b.rem, 0) + nb.reduce((s, b) => s + b.rem, 0);
  const better = (n: number, c: number) => n < bestNew || (n === bestNew && c < bestCh);

  function dfs(i: number) {
    if (++nodes > nodeLimit || (nodes % 5000 === 0 && Date.now() - t0 > limitMs)) return;
    if (i === items.length) {
      if (better(newCnt, chUsed)) {
        bestNew = newCnt;
        bestCh = chUsed;
        best = ch
          .filter((b) => b.used)
          .map((b): Bar => ({ sectionId, source: "chute", chuteId: b.c.id, num: b.c.num, length: b.c.length, pieces: b.items.slice() }))
          .concat(nb.map((b): Bar => ({ sectionId, source: "barre", length: L, pieces: b.items.slice() })));
      }
      return;
    }
    const lb = newCnt + Math.max(0, Math.ceil((suffix[i] - freeCap()) / (L + k)));
    if (lb > bestNew || (lb === bestNew && chUsed >= bestCh)) return;
    const s = size[i];
    const seen = new Set<string>();
    // 1) barres déjà entamées, la plus remplie d'abord
    const opened = [...ch.filter((b) => b.used), ...nb].filter((b) => b.rem >= s).sort((a, b) => a.rem - b.rem);
    for (const b of opened) {
      if (seen.has("o" + b.rem)) continue;
      seen.add("o" + b.rem);
      b.rem -= s;
      b.items.push(items[i]);
      dfs(i + 1);
      b.rem += s;
      b.items.pop();
    }
    // 2) une chute pas encore utilisée, la plus petite qui convient d'abord
    for (const b of ch) {
      if (b.used || b.rem < s || seen.has("c" + b.c.length)) continue;
      seen.add("c" + b.c.length);
      b.used = true;
      b.rem -= s;
      b.items.push(items[i]);
      chUsed += b.c.length;
      dfs(i + 1);
      b.used = false;
      b.rem += s;
      b.items.pop();
      chUsed -= b.c.length;
    }
    // 3) une barre neuve
    if (s <= L + k && newCnt + 1 <= bestNew) {
      nb.push({ rem: L + k - s, items: [items[i]] });
      newCnt++;
      dfs(i + 1);
      nb.pop();
      newCnt--;
    }
  }
  dfs(0);
  return best;
}

/** Résumé d'un plan : pièces, chutes utilisées, barres neuves, restes gardés, déchet. */
export function summarise(bars: Bar[], kerf: number, minKeep: (sectionId: string) => number) {
  let kept = 0;
  let scrap = 0;
  for (const b of bars) {
    const r = remainderOf(b.pieces, b.length, kerf);
    if (r > 0 && r >= minKeep(b.sectionId)) kept++;
    else scrap += r;
  }
  return {
    pieces: bars.reduce((n, b) => n + b.pieces.length, 0),
    newBars: bars.filter((b) => b.source === "barre").length,
    used: bars.filter((b) => b.source === "chute").length,
    kept,
    scrap,
  };
}

/** Barres neuves nécessaires par section. */
export function newBarsBySection(bars: Bar[]) {
  const out: Record<string, number> = {};
  for (const b of bars) if (b.source === "barre") out[b.sectionId] = (out[b.sectionId] ?? 0) + 1;
  return out;
}

/** Quantité arrondie au lot d'achat supérieur. */
export function roundLot(n: number, lot: number) {
  const l = lot >= 1 ? lot : 1;
  return n > 0 ? Math.ceil(n / l) * l : 0;
}

/** Pièces d'une liste de machines × quantités. */
export function machinePieces(list: { pieces: { sectionId: string; length: number; qty: number }[]; count: number }[]): Piece[] {
  const out: Piece[] = [];
  for (const m of list) for (const p of m.pieces) for (let i = 0; i < p.qty * m.count; i++) out.push({ sectionId: p.sectionId, length: p.length });
  return out;
}
