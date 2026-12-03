import { cn } from "@/lib/utils";
import { remainderOf } from "@/lib/decoupe/optimise";
import { sectionPhoto, shortName } from "@/lib/decoupe/labels";
import type { SectionIcon } from "@/lib/decoupe/load";

/** Coupe d'un profilé aluminium (rainures en T), aux proportions de sa section (40X40, 80X40, 80X80…). */
function ProfileDrawing({ name, className }: { name: string; className?: string }) {
  const m = /(\d+)\s*x\s*(\d+)/i.exec(name);
  const w = m ? Number(m[1]) : 40;
  const h = m ? Number(m[2]) : 40;
  const cols = Math.max(1, Math.round(w / 40));
  const rows = Math.max(1, Math.round(h / 40));
  const C = 40;
  const W = cols * C;
  const H = rows * C;
  const slots: string[] = [];
  const slot = (x: number, y: number, dir: "t" | "b" | "l" | "r") => {
    // Ouverture de 8, gorge en T de 16 × 5
    if (dir === "t") slots.push(`M${x - 4},${y} h8 v3 h4 v5 h-16 v-5 h4 z`);
    if (dir === "b") slots.push(`M${x - 4},${y} h8 v-3 h4 v-5 h-16 v5 h4 z`);
    if (dir === "l") slots.push(`M${x},${y - 4} v8 h3 v4 h5 v-16 h-5 v4 z`);
    if (dir === "r") slots.push(`M${x},${y - 4} v8 h-3 v4 h-5 v-16 h5 v4 z`);
  };
  for (let c = 0; c < cols; c++) {
    slot(c * C + C / 2, 0, "t");
    slot(c * C + C / 2, H, "b");
  }
  for (let r = 0; r < rows; r++) {
    slot(0, r * C + C / 2, "l");
    slot(W, r * C + C / 2, "r");
  }
  const holes: [number, number][] = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) holes.push([c * C + C / 2, r * C + C / 2]);
  const id = `pf-${cols}-${rows}`;
  return (
    <svg viewBox={`-6 -6 ${W + 12} ${H + 12}`} className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef1f5" />
          <stop offset="0.55" stopColor="#c9d0d9" />
          <stop offset="1" stopColor="#9ea8b5" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width={W} height={H} rx="3" fill={`url(#${id})`} stroke="#7d8794" strokeWidth="0.8" />
      {slots.map((d, i) => (
        <path key={i} d={d} fill="#4d5560" />
      ))}
      {holes.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="6.5" fill="#b3bcc7" stroke="#7d8794" strokeWidth="0.6" />
          <circle cx={x} cy={y} r="3.4" fill="#4d5560" />
        </g>
      ))}
    </svg>
  );
}

/**
 * Goulotte vue de face (bout coupé) : section carrée ou rectangulaire, couvercle et câbles,
 * comme le dessin des profilés.
 */
function GoulotteDrawing({ shape, className }: { shape: SectionIcon; className?: string }) {
  const W = shape === "rect" ? 64 : 40;
  const H = 40;
  const t = 3.5; // épaisseur des parois
  const lid = 5; // couvercle
  const id = `gt-${shape}`;
  const cables =
    shape === "rect"
      ? [
          [14, 31, 7, "#3b6fd8"],
          [29, 32, 6, "#9aa3ae"],
          [43, 31, 7, "#e0b324"],
          [53, 33, 5, "#3b6fd8"],
          [22, 21, 6, "#e0b324"],
          [37, 21, 6, "#9aa3ae"],
        ]
      : [
          [13, 31, 7, "#3b6fd8"],
          [27, 32, 6, "#e0b324"],
          [20, 20, 6, "#9aa3ae"],
        ];
  return (
    <svg viewBox={`-4 -2 ${W + 8} ${H + lid + 6}`} className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef1f5" />
          <stop offset="0.55" stopColor="#c9d0d9" />
          <stop offset="1" stopColor="#9ea8b5" />
        </linearGradient>
      </defs>
      {/* Corps en U */}
      <rect x="0" y={lid} width={W} height={H} rx="2" fill={`url(#${id})`} stroke="#7d8794" strokeWidth="0.8" />
      <rect x={t} y={lid} width={W - 2 * t} height={H - t} fill="#3f4650" />
      {/* Câbles */}
      {cables.map(([x, y, r, c], i) => (
        <g key={i}>
          <circle cx={x} cy={Number(y) + lid - 6} r={Number(r)} fill={String(c)} />
          <circle cx={x} cy={Number(y) + lid - 6} r={Number(r) * 0.45} fill="#d9dee5" opacity="0.9" />
        </g>
      ))}
      {/* Couvercle */}
      <rect x="-2" y="0" width={W + 4} height={lid + 1} rx="1.5" fill="#f4f6f9" stroke="#7d8794" strokeWidth="0.8" />
    </svg>
  );
}

/** Icône dessinée d'une section selon sa famille et la forme choisie. */
export function SectionIconDrawing({ family, shape, className }: { family: "profile" | "goulotte"; shape: SectionIcon; className?: string }) {
  if (family === "goulotte") return <GoulotteDrawing shape={shape} className={className} />;
  return <ProfileDrawing name={shape === "rect" ? "80X40" : "40X40"} className={cn("p-1", className)} />;
}

/** Photo importée, sinon icône choisie (carré / rectangle), sinon photo de la goulotte ou dessin du profilé. */
export function SectionVisual({
  name,
  family,
  photoUrl,
  icon,
  className,
}: {
  name: string;
  family: "profile" | "goulotte";
  photoUrl?: string | null;
  icon?: SectionIcon | null;
  className?: string;
}) {
  if (!photoUrl && icon) return <SectionIconDrawing family={family} shape={icon} className={className} />;
  const photo = photoUrl || sectionPhoto(name, family);
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt="" draggable={false} className={cn("object-contain", className)} />;
  }
  return <ProfileDrawing name={name} className={cn("p-1", className)} />;
}

/** Nom court affiché : « 40x60 » pour une goulotte, « 40X40 » pour un profilé. */
export function SectionName({ name }: { name: string }) {
  return <>{shortName(name)}</>;
}

/**
 * Barre de découpe : pièces en bleu, trait de scie en noir, reste vert (remis en stock) ou gris (déchet).
 */
export function BarDiagram({
  pieces,
  total,
  kerf,
  minKeep,
  highlight,
  doneCount,
  className,
}: {
  pieces: number[];
  total: number;
  kerf: number;
  minKeep: number;
  highlight?: number | "rest";
  doneCount?: number;
  className?: string;
}) {
  const rest = remainderOf(pieces, total, kerf);
  const kept = rest > 0 && rest >= minKeep;
  const pct = (v: number) => `${(v / total) * 100}%`;
  return (
    <div
      role="img"
      aria-label={`Coupes ${pieces.join(", ")} mm, reste ${rest} mm ${kept ? "gardé" : "au déchet"}`}
      className={cn("flex h-9 w-full overflow-hidden rounded-[10px] bg-sunken ring-1 ring-line-strong", className)}
    >
      {pieces.map((len, i) => (
        <div key={i} className="contents">
          <div
            style={{ width: pct(len) }}
            className={cn(
              "grid min-w-0 place-items-center overflow-hidden whitespace-nowrap font-mono text-[12.5px] font-semibold text-white transition-[filter,opacity]",
              i % 2 ? "bg-[var(--brand-sky)]" : "bg-[var(--primary)]",
              doneCount !== undefined && i < doneCount && "opacity-45",
              highlight === i && "relative z-[1] bg-accent text-[#1f2a44] ring-2 ring-inset ring-white/70",
            )}
            title={`Pièce ${len} mm`}
          >
            {len / total > 0.07 ? len : ""}
          </div>
          {(i < pieces.length - 1 || rest > 0) && <div style={{ width: pct(Math.max(kerf, total * 0.003)) }} className="shrink-0 bg-[#1f2a44]" />}
        </div>
      ))}
      {rest > 0 && (
        <div
          style={{ width: pct(rest) }}
          className={cn(
            "grid min-w-0 place-items-center overflow-hidden whitespace-nowrap font-mono text-[12.5px] font-semibold",
            kept ? "bg-[color-mix(in_oklab,var(--success)_78%,white)] text-white" : "bg-[repeating-linear-gradient(135deg,#c3cad4_0_6px,#b3bbc6_6px_12px)] text-[#3d4652]",
            highlight === "rest" && "ring-2 ring-inset ring-accent",
          )}
          title={kept ? `Reste ${rest} mm remis en stock` : `Déchet ${rest} mm`}
        >
          {rest / total > 0.07 ? rest : ""}
        </div>
      )}
    </div>
  );
}

/** Légende des couleurs des barres. */
export function BarLegend({ className }: { className?: string }) {
  const item = (cls: string, label: string) => (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("inline-block size-3 rounded-[4px]", cls)} aria-hidden />
      {label}
    </span>
  );
  return (
    <p className={cn("flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-subtle", className)}>
      {item("bg-[var(--primary)]", "pièces")}
      {item("bg-[#1f2a44]", "trait de scie")}
      {item("bg-[color-mix(in_oklab,var(--success)_78%,white)]", "reste remis en stock")}
      {item("bg-[#b8c0ca]", "déchet")}
    </p>
  );
}
