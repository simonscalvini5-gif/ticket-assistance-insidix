import Link from "next/link";
import { BrandLogo } from "@/components/brand/logo";
import type { CurrentUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";
import type { Appearance } from "@/lib/settings";
import { DesktopNav } from "./app-nav";
import type { NavItem } from "./nav-items";
import { UserMenu } from "./user-menu";

/** En-tête blanc (charte TDM by Insidix) : logo, navigation centrée soulignée en jaune, compte. */
export function AppHeader({ user, appearance, items }: { user: CurrentUser; appearance: Appearance; items: NavItem[] }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/90 dark:bg-[#0b1730]/95">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-6 px-4 sm:px-6 lg:h-[84px] lg:px-8">
        <Link href="/" className="shrink-0 rounded-lg" aria-label="Accueil">
          <BrandLogo logoUrl={appearance.logo_url} height={40} className="hidden dark:hidden sm:block" />
          <BrandLogo logoUrl={appearance.logo_url} height={32} className="sm:hidden dark:hidden" />
          <BrandLogo variant="white" height={36} className="hidden dark:block" />
        </Link>
        <DesktopNav items={items} />
        <div className="ml-auto lg:ml-0">
          <UserMenu name={user.fullName} email={user.email} roleLabel={ROLE_LABELS[user.role]} />
        </div>
      </div>
    </header>
  );
}
