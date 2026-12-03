import { Suspense, type ReactNode } from "react";
import { AppFooter } from "@/components/layout/app-footer";
import { AppHeader } from "@/components/layout/app-header";
import { MobileNav } from "@/components/layout/app-nav";
import { navItems } from "@/components/layout/nav-items";
import { QueryToasts } from "@/components/layout/query-toasts";
import { can, requireUser, ticketsHome } from "@/lib/auth";
import { isMethodeRole } from "@/lib/permissions";
import { getAppearance } from "@/lib/settings";

/** Zone protégée. Menu du haut : Tickets · Découpe (tous) · Paramètres (Bureau Méthode et administrateurs). */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, appearance] = await Promise.all([requireUser(), getAppearance()]);
  const methode = isMethodeRole(user.role);
  const items = navItems({
    ticketsHref: methode ? ticketsHome(user) : "/accueil",
    settings: methode,
  });
  const canCreate = can(user, "create_ticket");
  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader user={user} appearance={appearance} items={items} canCreate={methode && canCreate} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-10 pt-6 sm:px-6 sm:pt-8 lg:px-8">{children}</main>
      <AppFooter />
      <MobileNav items={items} canCreate={canCreate} />
      <Suspense>
        <QueryToasts />
      </Suspense>
    </div>
  );
}
