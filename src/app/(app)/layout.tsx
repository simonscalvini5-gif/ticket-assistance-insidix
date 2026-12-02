import { Suspense, type ReactNode } from "react";
import { AppFooter } from "@/components/layout/app-footer";
import { AppHeader } from "@/components/layout/app-header";
import { MobileNav } from "@/components/layout/app-nav";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { QueryToasts } from "@/components/layout/query-toasts";
import { can, requireUser } from "@/lib/auth";
import { getAppearance } from "@/lib/settings";

/** Zone protégée : en-tête avec le logo TDM sur toutes les pages. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, appearance] = await Promise.all([requireUser(), getAppearance()]);
  const items = NAV_ITEMS.filter((i) => !i.permission || can(user, i.permission));
  return (
    <>
      <AppHeader user={user} appearance={appearance} items={items} />
      <main className="mx-auto w-full max-w-7xl px-4 pb-8 pt-6 sm:px-6 sm:pt-8 lg:px-8">{children}</main>
      <AppFooter siteName={appearance.site_name} />
      <MobileNav items={items} />
      <Suspense>
        <QueryToasts />
      </Suspense>
    </>
  );
}
