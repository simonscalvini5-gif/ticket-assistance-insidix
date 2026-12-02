import { STATUS_META, type Status } from "@/lib/indicators/definitions";

/** Jauge circulaire (anneau) comme les graphiques « anneau » du classeur : atteinte de l'objectif, couleur du statut. */
export function Gauge({ ratio, status, label, size = 112 }: { ratio: number; status: Status; label: string; size?: number }) {
  const r = 42;
  const len = 2 * Math.PI * r;
  const value = Math.max(0, Math.min(1, ratio));
  const color = STATUS_META[status].color;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeWidth="10" />
        {status !== "sans_donnees" && value > 0 && (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${len * value} ${len}`}
            className="[animation:gauge-fill_0.9s_cubic-bezier(.2,.8,.2,1)_both]"
            style={{ ["--len" as string]: `${len * value}` }}
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-head text-[1.55rem] font-bold leading-none tabular-nums text-fg">{label}</span>
      </div>
    </div>
  );
}

export function StatusPill({ status, className = "" }: { status: Status; className?: string }) {
  const m = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${className}`} style={{ backgroundColor: m.soft, color: m.text }}>
      <span className="size-2 rounded-full" style={{ backgroundColor: m.color }} aria-hidden />
      {m.label}
    </span>
  );
}
