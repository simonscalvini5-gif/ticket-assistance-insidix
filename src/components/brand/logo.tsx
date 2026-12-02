import { cn } from "@/lib/utils";

/** Logo TDM (logo personnalisé de Paramètres › Apparence, sinon /logo-tdm.png). */
export function BrandLogo({
  logoUrl,
  siteName,
  showName = true,
  size = 40,
  className,
}: {
  logoUrl?: string | null;
  siteName?: string;
  showName?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoUrl || "/logo-tdm.png"}
        alt="Logo TDM"
        width={size}
        height={size}
        className="shrink-0 rounded-xl object-contain drop-shadow-[0_8px_16px_rgb(37_99_235/0.35)]"
        style={{ width: size, height: size }}
      />
      {showName && siteName && <span className="truncate text-lg font-bold tracking-tight text-fg">{siteName}</span>}
    </span>
  );
}
