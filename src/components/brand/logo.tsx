import { cn } from "@/lib/utils";

/** Logo « TDM by Insidix » (logo personnalisé de Paramètres › Apparence, sinon /logo-tdm.png). */
export function BrandLogo({
  logoUrl,
  variant = "color",
  height = 40,
  className,
}: {
  logoUrl?: string | null;
  variant?: "color" | "white";
  /** Hauteur en px ; `null` = hauteur donnée par les classes (className). */
  height?: number | null;
  className?: string;
  /** @deprecated le logo contient déjà le nom */
  siteName?: string;
  /** @deprecated */
  showName?: boolean;
  /** @deprecated utiliser height */
  size?: number;
}) {
  const src = variant === "white" ? "/logo-tdm-blanc.png" : logoUrl || "/logo-tdm.png";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="TDM by Insidix" className={cn("block w-auto shrink-0 object-contain", className)} style={height == null ? undefined : { height }} />
  );
}
