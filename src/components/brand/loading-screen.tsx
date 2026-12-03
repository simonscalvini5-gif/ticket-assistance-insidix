import { cn } from "@/lib/utils";

/**
 * Écran de chargement : fond uni, logo TDM by Insidix, filet de progression et libellé
 * en chasse fixe. 100 % CSS : affiché instantanément.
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
        delayed ? "animate-fade-in-delayed bg-bg/85" : "bg-bg",
        className,
      )}
    >
      <div className="flex w-[260px] flex-col items-center sm:w-[300px]">
        <div
          className="animate-tdm-breath h-14 w-full bg-contain bg-center bg-no-repeat sm:h-16 dark:hidden"
          style={{ backgroundImage: "var(--logo-url, url(/logo-tdm.png))" }}
          aria-label="TDM by Insidix"
        />
        <div
          className="animate-tdm-breath hidden h-14 w-full bg-contain bg-center bg-no-repeat sm:h-16 dark:block"
          style={{ backgroundImage: "url(/logo-tdm-blanc.png)" }}
          aria-hidden
        />
        <div className="mt-6 w-full">
          {progress === "fill" ? (
            <div className="h-px w-full overflow-hidden bg-line">
              <div className="h-full w-full origin-left bg-[var(--brand-ui)] [animation:progress-fill_1.2s_ease-out_both]" />
            </div>
          ) : (
            <div className="tdm-line h-px w-full bg-line" />
          )}
          <p className="eyebrow mt-3 flex items-center justify-between">
            <span>{label}</span>
            <span className="inline-block size-[5px] bg-accent" aria-hidden />
          </p>
        </div>
      </div>
    </div>
  );
}
