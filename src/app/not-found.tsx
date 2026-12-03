import { SearchX } from "lucide-react";
import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="glass hud w-full max-w-md rounded-xl p-8 sm:p-10">
        <p className="eyebrow flex items-center gap-2">
          <SearchX className="size-3.5" /> Erreur 404
        </p>
        <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.015em] text-fg">Page introuvable</h1>
        <p className="mt-2 text-[14px] text-muted">Ce ticket ou cette page n&apos;existe pas, ou vous n&apos;y avez pas accès.</p>
        <LinkButton href="/" className="mt-6">
          Retour à l&apos;accueil
        </LinkButton>
      </div>
    </main>
  );
}
