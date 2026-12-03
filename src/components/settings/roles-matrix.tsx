"use client";

import { Check, Lock } from "lucide-react";
import { setRolePermission } from "@/app/(app)/methode/parametres/actions";
import { ROLE_LABELS, isPermissionAllowedForRole, type Permission, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { Section } from "./section";
import { useRun } from "./use-run";

export function RolesMatrix({
  permissions,
  matrix,
  editable,
}: {
  permissions: { code: string; label: string; description: string | null }[];
  matrix: { role: Role; permission: string; allowed: boolean }[];
  editable: boolean;
}) {
  const { pending, run } = useRun();
  const allowed = (role: Role, perm: string) => role === "admin" || matrix.some((m) => m.role === role && m.permission === perm && m.allowed);
  const roles: Role[] = ["operateur", "methode", "admin"];

  return (
    <Section
      title="Rôles et droits"
      description={
        editable
          ? "Cochez ou décochez les droits de chaque rôle. Les administrateurs ont toujours tous les droits. Les opérateurs ne voient que leurs propres tickets : l'espace Méthode (tickets de tous, dashboards, indicateurs, exports, paramètres) leur est toujours fermé."
          : "Seuls les administrateurs peuvent modifier cette matrice. Vous la consultez en lecture seule."
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="py-3 pr-4 font-semibold text-subtle">Droit</th>
              {roles.map((r) => (
                <th key={r} className="w-32 px-2 py-3 text-center font-semibold text-fg">
                  {ROLE_LABELS[r]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissions.map((p) => (
              <tr key={p.code} className="border-b border-line/60 last:border-0">
                <td className="py-3.5 pr-4">
                  <p className="font-semibold text-fg">{p.label}</p>
                  {p.description && <p className="text-xs text-subtle">{p.description}</p>}
                </td>
                {roles.map((r) => {
                  const reserved = !isPermissionAllowedForRole(r, p.code as Permission);
                  const on = !reserved && allowed(r, p.code);
                  const locked = r === "admin" || reserved || !editable;
                  return (
                    <td key={r} className="px-2 py-3.5 text-center">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        aria-label={`${p.label} — ${ROLE_LABELS[r]}`}
                        title={reserved ? "Réservé au Bureau Méthode et aux administrateurs" : undefined}
                        disabled={locked || pending}
                        onClick={() => run(() => setRolePermission(r as "operateur" | "methode", p.code, !on))}
                        className={cn(
                          "mx-auto grid size-10 place-items-center rounded-xl ring-1 transition",
                          on ? "bg-brand text-white ring-brand" : "bg-surface-strong text-transparent ring-line hover:ring-brand/50",
                          locked && "cursor-not-allowed opacity-70",
                        )}
                      >
                        {r === "admin" ? <Lock className="size-4 text-white" /> : reserved ? <Lock className="size-4 text-subtle" /> : <Check className="size-5" strokeWidth={3} />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
