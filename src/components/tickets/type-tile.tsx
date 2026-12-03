import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight, Check } from "lucide-react";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { cn } from "@/lib/utils";

type TileType = { label: string; description?: string | null; icon: string; color: string };

const tileCls =
  "group lift shine topbar flex w-full items-center gap-4 rounded-2xl border bg-surface p-4 pt-5 text-left shadow-[var(--shadow-glass)] sm:min-h-[196px] sm:flex-col sm:items-stretch sm:gap-0 sm:p-6";

function TileContent({ type, active }: { type: TileType; active?: boolean }) {
  return (
    <>
      <span
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-2xl transition-all duration-300 sm:size-14",
          active
            ? "bg-[linear-gradient(135deg,var(--brand-sky),var(--primary))] text-white shadow-[0_10px_22px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
            : "bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_9%,transparent),color-mix(in_oklab,var(--brand-sky)_17%,transparent))] text-brand group-hover:scale-105 group-hover:bg-[linear-gradient(135deg,var(--brand-sky),var(--primary))] group-hover:text-white group-hover:shadow-[0_10px_22px_color-mix(in_oklab,var(--primary)_35%,transparent)]",
        )}
      >
        <DynamicIcon name={type.icon} className="size-7" strokeWidth={1.6} />
      </span>
      <div className="min-w-0 pr-8 sm:mt-auto sm:pt-5">
        <span className="block font-head text-[18px] font-semibold leading-tight text-fg sm:text-[21px]">{type.label}</span>
        {type.description && <span className="mt-1 line-clamp-2 block text-[13.5px] leading-snug text-subtle">{type.description}</span>}
      </div>
      {active ? (
        <span className="absolute right-4 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-primary text-white shadow-md sm:bottom-5 sm:right-5 sm:top-auto sm:translate-y-0">
          <Check className="size-4" strokeWidth={2.75} />
        </span>
      ) : (
        <span className="absolute right-4 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-primary/[0.08] text-brand transition-all duration-300 sm:bottom-5 sm:right-5 sm:top-auto sm:-translate-x-2 sm:translate-y-0 sm:opacity-0 sm:group-hover:translate-x-0 sm:group-hover:opacity-100">
          <ArrowRight className="size-4" strokeWidth={2.25} aria-hidden />
        </span>
      )}
    </>
  );
}

/** Rubrique (type de demande) : carte arrondie qui mène directement à l'assistant. */
export function TypeTileLink({ type, href, index = 0 }: { type: TileType; href: string; index?: number }) {
  return (
    <Link href={href} className={cn(tileCls, "animate-rise border-line")} style={{ "--i": index } as CSSProperties}>
      <TileContent type={type} />
    </Link>
  );
}

/** Rubrique sélectionnable (assistant de création). */
export function TypeTileButton({ type, active, onClick }: { type: TileType; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(tileCls, active ? "border-[var(--primary)] shadow-[0_0_0_2px_var(--primary),var(--shadow-hover)]" : "border-line")}
    >
      <TileContent type={type} active={active} />
    </button>
  );
}
