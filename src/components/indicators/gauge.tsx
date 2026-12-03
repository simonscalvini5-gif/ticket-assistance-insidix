import { STATUS_META, type Status } from "@/lib/indicators/definitions";
import { cn } from "@/lib/utils";

/**
 * Jauge d'atteinte de l'objectif : arc de 270° gradué, valeur au centre en chasse fixe.
 * Couleur = statut (dans la cible / vigilance / hors cible).
 */
export function Gauge({ ratio, status, label, size = 112 }: { ratio: number; status: Status; label: string; size?: number }) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const arc = circ * 0.75;
  const value = Math.max(0, Math.min(1, ratio));
  const color = STATUS_META[status].color;
  const ticks = Array.from({ length: 11 }, (_, i) => -225 + i * 27);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
        {ticks.map((deg, i) => {
          const a = (deg * Math.PI) / 180;
          const r1 = 47;
          const r2 = i % 5 === 0 ? 43.5 : 45;
          return (
            <line
              key={deg}
              x1={50 + Math.cos(a) * r1}
              y1={50 + Math.sin(a) * r1}
              x2={50 + Math.cos(a) * r2}
              y2={50 + Math.sin(a) * r2}
              stroke="var(--line-strong)"
              strokeWidth="1"
            />
          );
        })}
        <g transform="rotate(135 50 50)">
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeWidth="6" strokeDasharray={`${arc} ${circ}`} />
          {status !== "sans_donnees" && value > 0 && (
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={color}
              strokeWidth="6"
              strokeDasharray={`${arc * value} ${circ}`}
              className="[animation:gauge-fill_0.9s_cubic-bezier(.2,.8,.2,1)_both]"
              style={{ ["--len" as string]: `${arc * value}` }}
            />
          )}
        </g>
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="tabular font-mono text-[1.3rem] font-medium leading-none text-fg">{label}</span>
      </div>
    </div>
  );
}

export function StatusPill({ status, className = "" }: { status: Status; className?: string }) {
  const m = STATUS_META[status];
  return (
    <span
      className={cn("inline-flex h-6 items-center gap-1.5 rounded-sm border px-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-fg", className)}
      style={{ borderColor: `color-mix(in oklab, ${m.color} 50%, transparent)`, backgroundColor: `color-mix(in oklab, ${m.color} 9%, transparent)` }}
    >
      <span className="size-[7px] rounded-full" style={{ backgroundColor: m.color }} aria-hidden />
      {m.label}
    </span>
  );
}
