import { cn } from "@/lib/utils";

/**
 * Écran de chargement : logo TDM en relief (pulsation + rotation 3D douce),
 * fond dégradé et barre de progression. 100 % CSS : s'affiche instantanément.
 * Le logo vient de la variable CSS --logo-url (définie par le layout racine).
 */
export function LoadingScreen({
  label = "Chargement…",
  delayed = false,
  progress,
  className,
}: {
  label?: string;
  delayed?: boolean;
  progress?: "indeterminate" | "fill";
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed inset-0 z-[90] grid place-items-center overflow-hidden",
        "bg-[radial-gradient(circle_at_30%_20%,color-mix(in_oklab,var(--brand)_70%,white),transparent_55%),radial-gradient(circle_at_80%_80%,#7c3aed,transparent_50%),linear-gradient(135deg,var(--brand),#0f172a)]",
        delayed && "animate-fade-in-delayed",
        className,
      )}
    >
      <div className="flex flex-col items-center px-6">
        <div className="relative size-36 sm:size-44">
          <div className="animate-logo-glow absolute inset-[-20%] rounded-full bg-white/40 blur-3xl" aria-hidden />
          <div
            className="animate-logo-float relative size-full rounded-[2.2rem] bg-contain bg-center bg-no-repeat drop-shadow-[0_30px_40px_rgb(0_0_0/0.45)]"
            style={{ backgroundImage: "var(--logo-url, url(/logo-tdm.png))" }}
            aria-label="Logo TDM"
          />
        </div>
        <p className="mt-10 text-lg font-semibold tracking-wide text-white/95">{label}</p>
        <div className="mt-4 h-1.5 w-60 overflow-hidden rounded-full bg-white/20">
          {progress === "fill" ? (
            <div className="h-full w-full origin-left rounded-full bg-white [animation:progress-fill_1.2s_ease-out_both]" />
          ) : (
            <div className="animate-progress h-full w-full rounded-full bg-white" />
          )}
        </div>
      </div>
    </div>
  );
}
