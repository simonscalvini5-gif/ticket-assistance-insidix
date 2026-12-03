import Link from "next/link";
import { Plus } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { LinkButton } from "@/components/ui/button";
import type { CurrentUser } from "@/lib/auth";
import { ROLE_LABELS, isMethodeRole } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { Appearance } from "@/lib/settings";
import { DesktopNav } from "./app-nav";
import { HeaderShell } from "./header-shell";
import type { NavItem } from "./nav-items";
import { UserMenu } from "./user-menu";

/** En-tête blanc (charte TDM by Insidix) : logo, navigation centrée soulignée en jaune, « Nouveau ticket », compte. */
export function AppHeader({ user, appearance, items, canCreate }: { user: CurrentUser; appearance: Appearance; items: NavItem[]; canCreate: boolean }) {
  return (
    <HeaderShell>
      <div className="mx-auto flex h-[68px] max-w-7xl items-center gap-6 px-4 transition-[height] duration-300 sm:px-6 lg:h-[84px] lg:px-8 lg:group-data-[scrolled=true]/header:h-[68px]">
        <Link href="/" className="flex shrink-0 items-center rounded-lg" aria-label="Accueil">
          <BrandLogo logoUrl={appearance.logo_url} height={null} className="h-8 transition-[height] duration-300 lg:h-[42px] lg:group-data-[scrolled=true]/header:h-9 dark:hidden" />
          <BrandLogo variant="white" height={null} className="hidden h-8 transition-[height] duration-300 lg:h-[42px] lg:group-data-[scrolled=true]/header:h-9 dark:block" />
        </Link>
        <DesktopNav items={items} />
        <div className={cn("ml-auto flex items-center gap-3", items.length > 0 && "lg:ml-0")}>
          {canCreate && (
            <LinkButton href="/tickets/nouveau" icon={<Plus className="size-4" strokeWidth={2.25} />} className="hidden rounded-[14px] lg:inline-flex">
              Nouveau ticket
            </LinkButton>
          )}
          <UserMenu name={user.fullName} email={user.email} roleLabel={ROLE_LABELS[user.role]} showMyTickets={isMethodeRole(user.role)} />
        </div>
      </div>
    </HeaderShell>
  );
}
