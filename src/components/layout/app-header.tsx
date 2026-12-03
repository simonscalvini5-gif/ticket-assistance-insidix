import Link from "next/link";
import { Plus } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { LinkButton } from "@/components/ui/button";
import type { CurrentUser } from "@/lib/auth";
import { ROLE_LABELS, isMethodeRole } from "@/lib/permissions";
import type { Appearance } from "@/lib/settings";
import { DesktopNav } from "./app-nav";
import type { NavItem } from "./nav-items";
import { UserMenu } from "./user-menu";

/** En-tête fin : logo, onglets (espace Méthode), bouton « Nouveau ticket », compte. */
export function AppHeader({ user, appearance, items, canCreate }: { user: CurrentUser; appearance: Appearance; items: NavItem[]; canCreate: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
      <div className="mx-auto flex h-14 max-w-7xl items-stretch gap-6 px-4 sm:px-6 lg:h-16 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="Accueil">
          <BrandLogo logoUrl={appearance.logo_url} height={26} className="dark:hidden" />
          <BrandLogo variant="white" height={24} className="hidden dark:block" />
          <span className="hidden h-5 w-px bg-line-strong md:block" aria-hidden />
          <span className="eyebrow hidden md:block">{isMethodeRole(user.role) ? "Bureau Méthode" : "Assistance atelier"}</span>
        </Link>
        <DesktopNav items={items} />
        <div className="ml-auto flex items-center gap-3">
          {canCreate && (
            <LinkButton href="/tickets/nouveau" size="sm" icon={<Plus className="size-4" strokeWidth={2} />} className="hidden lg:inline-flex">
              Nouveau ticket
            </LinkButton>
          )}
          <UserMenu name={user.fullName} email={user.email} roleLabel={ROLE_LABELS[user.role]} showMyTickets={isMethodeRole(user.role)} />
        </div>
      </div>
    </header>
  );
}
