import Link from "next/link";
import { BrandLogo } from "@/components/brand/logo";
import type { CurrentUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";
import type { Appearance } from "@/lib/settings";
import { DesktopNav } from "./app-nav";
import type { NavItem } from "./nav-items";
import { UserMenu } from "./user-menu";

export function AppHeader({ user, appearance, items }: { user: CurrentUser; appearance: Appearance; items: NavItem[] }) {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <div className="glass mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 rounded-3xl pl-3 pr-2 sm:pl-4">
        <Link href="/" className="min-w-0 rounded-xl" aria-label="Accueil">
          <BrandLogo logoUrl={appearance.logo_url} siteName={appearance.site_name} size={40} className="[&>span]:hidden sm:[&>span]:inline" />
        </Link>
        <DesktopNav items={items} />
        <UserMenu name={user.fullName} email={user.email} roleLabel={ROLE_LABELS[user.role]} />
      </div>
    </header>
  );
}
