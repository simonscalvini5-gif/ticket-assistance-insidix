import { SearchX } from "lucide-react";
import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="glass max-w-md rounded-4xl p-10 text-center">
        <div className="mx-auto mb-5 grid size-16 place-items-center rounded-3xl bg-brand/10 text-brand">
          <SearchX className="size-8" />
        </div>
        <h1 className="text-2xl font-bold text-fg">Page introuvable</h1>
        <p className="mt-2 text-muted">Ce ticket ou cette page n&apos;existe pas, ou vous n&apos;y avez pas accès.</p>
        <LinkButton href="/" className="mt-6">
          Retour à l&apos;accueil
        </LinkButton>
      </div>
    </main>
  );
}
