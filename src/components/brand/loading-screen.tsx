import { cn } from "@/lib/utils";

/**
 * Écran de chargement : logo TDM by Insidix qui « respire » avec une rotation 3D douce,
 * sur fond dégradé clair, et ligne de progression jaune. 100 % CSS : affiché instantanément.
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
        delayed
          ? "animate-fade-in-delayed bg-white/75 backdrop-blur-sm dark:bg-[#0a1428]/80"
          : "bg-[radial-gradient(120%_90%_at_50%_0%,#ffffff_0%,#f3f6fb_55%,#e6edf7_100%)] dark:bg-[radial-gradient(120%_90%_at_50%_0%,#13244a_0%,#0a1428_70%)]",
        className,
      )}
    >
      <div className="flex flex-col items-center gap-4 px-6">
        <div
          className="animate-tdm-breath h-16 w-[250px] bg-contain bg-center bg-no-repeat drop-shadow-[0_18px_28px_rgb(21_43_92/0.18)] sm:h-20 sm:w-[310px] dark:hidden"
          style={{ backgroundImage: "var(--logo-url, url(/logo-tdm.png))" }}
          aria-label="TDM by Insidix"
        />
        <div
          className="animate-tdm-breath hidden h-16 w-[250px] bg-contain bg-center bg-no-repeat sm:h-20 sm:w-[310px] dark:block"
          style={{ backgroundImage: "url(/logo-tdm-blanc.png)" }}
          aria-hidden
        />
        {progress === "fill" ? (
          <div className="h-[3px] w-44 overflow-hidden rounded-full bg-brand/10">
            <div className="h-full w-full origin-left rounded-full bg-accent [animation:progress-fill_1.2s_ease-out_both]" />
          </div>
        ) : (
          <div className="tdm-line h-[3px] w-28 rounded-full bg-brand/10" />
        )}
        <p className="text-sm font-medium tracking-wide text-subtle">{label}</p>
      </div>
    </div>
  );
}
