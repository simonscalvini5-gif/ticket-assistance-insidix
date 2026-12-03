import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { cn } from "@/lib/utils";

type TileType = { label: string; description?: string | null; icon: string; color: string };

const tileCls =
  "group relative flex min-h-[148px] w-full flex-col justify-between rounded-xl border bg-surface p-4 text-left transition-colors duration-150 sm:min-h-[168px] sm:p-5";

function TileContent({ type, index, active }: { type: TileType; index: number; active?: boolean }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-11 place-items-center border border-line bg-sunken text-fg transition-colors group-hover:border-line-strong">
          <DynamicIcon name={type.icon} className="size-[22px]" strokeWidth={1.5} />
        </span>
        <span className="flex items-center gap-2 font-mono text-[11px] text-subtle">
          <span className="tabular">{String(index + 1).padStart(2, "0")}</span>
          <span className="inline-block size-[7px]" style={{ backgroundColor: type.color }} aria-hidden />
        </span>
      </div>
      <div className="mt-4">
        <span className="block text-[15px] font-semibold leading-snug text-fg sm:text-base">{type.label}</span>
        {type.description && <span className="mt-1 line-clamp-2 block text-[12.5px] leading-snug text-subtle">{type.description}</span>}
      </div>
      {active ? (
        <span className="absolute bottom-3 right-3 grid size-6 place-items-center bg-primary text-white">
          <Check className="size-4" strokeWidth={2.5} />
        </span>
      ) : (
        <ArrowUpRight
          className="absolute bottom-4 right-4 size-4 -translate-x-1 translate-y-1 text-brand opacity-0 transition-all duration-150 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100"
          strokeWidth={2}
          aria-hidden
        />
      )}
    </>
  );
}

/** Rubrique carrée (type de demande) : lien direct vers l'assistant. */
export function TypeTileLink({ type, index, href }: { type: TileType; index: number; href: string }) {
  return (
    <Link href={href} className={cn(tileCls, "border-line hover:border-[var(--primary)] hover:bg-surface-strong")}>
      <TileContent type={type} index={index} />
    </Link>
  );
}

/** Rubrique carrée sélectionnable (assistant de création). */
export function TypeTileButton({ type, index, active, onClick }: { type: TileType; index: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        tileCls,
        active ? "border-[var(--primary)] shadow-[inset_0_0_0_1px_var(--primary)]" : "border-line hover:border-[var(--primary)] hover:bg-surface-strong",
      )}
    >
      <TileContent type={type} index={index} active={active} />
    </button>
  );
}
