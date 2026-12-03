"use client";

import { KeyRound, Pencil, Power, Search, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { createUser, deleteUser, sendPasswordReset, setUserActive, updateUser, type UserInput } from "@/app/(app)/methode/parametres/utilisateurs/actions";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { Avatar } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { formatDate } from "@/lib/format";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { Section } from "./section";

type U = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  workshop_id: string | null;
  can_manage_settings: boolean;
  active: boolean;
  created_at: string;
  tickets: number;
};

const ROLE_STYLE: Record<Role, string> = {
  operateur: "border-line text-muted",
  methode: "border-[var(--primary)]/45 text-brand",
  admin: "border-fg/60 text-fg",
};

export function UsersManager({ users, workshops, currentUser }: { users: U[]; workshops: { id: string; name: string }[]; currentUser: { id: string; isAdmin: boolean } }) {
  const [editing, setEditing] = useState<U | "new" | null>(null);
  const [q, setQ] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const filtered = useMemo(
    () =>
      users.filter(
        (u) => (!role || u.role === role) && (!q || `${u.first_name} ${u.last_name} ${u.email}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [users, q, role],
  );
  const workshopName = (id: string | null) => workshops.find((w) => w.id === id)?.name ?? "—";

  function run(fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>) {
    start(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.error);
      else {
        if (r.message) toast.success(r.message);
        router.refresh();
      }
    });
  }

  return (
    <Section
      title="Utilisateurs"
      description="Ajoutez un compte : la personne reçoit un e-mail pour choisir son mot de passe. La suppression d'un compte conserve ses tickets dans l'historique."
      actions={
        <Button onClick={() => setEditing("new")} icon={<UserPlus className="size-4" />}>
          Ajouter un compte
        </Button>
      }
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un nom ou un e-mail" className="h-11 pl-11" />
        </div>
        <Select value={role} onChange={(e) => setRole(e.target.value as Role | "")} className="h-11 sm:w-56" aria-label="Filtrer par rôle">
          <option value="">Tous les rôles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </Select>
      </div>

      <ul className="divide-y divide-line">
        {filtered.map((u) => {
          const name = `${u.first_name} ${u.last_name}`.trim() || u.email;
          const protectedAdmin = u.role === "admin" && !currentUser.isAdmin;
          const self = u.id === currentUser.id;
          return (
            <li key={u.id} className={cn("flex flex-col gap-3 py-4 md:flex-row md:items-center", !u.active && "opacity-60")}>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={name} className={cn(!u.active && "grayscale")} />
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                    {name}
                    {self && <span className="text-xs font-medium text-subtle">(vous)</span>}
                    <span className={cn("inline-flex h-6 items-center rounded-sm border px-2 font-mono text-[10.5px] uppercase tracking-[0.08em]", ROLE_STYLE[u.role])}>{ROLE_LABELS[u.role]}</span>
                    {u.can_manage_settings && u.role !== "admin" && (
                      <span className="inline-flex h-6 items-center gap-1 rounded-sm border border-line px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted">
                        <ShieldCheck className="size-3" /> Paramètres
                      </span>
                    )}
                    {!u.active && <span className="inline-flex h-6 items-center rounded-sm border border-danger/40 px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-danger">Désactivé</span>}
                  </p>
                  <p className="truncate text-sm text-subtle">
                    {u.email} · {workshopName(u.workshop_id)} · {u.tickets} ticket{u.tickets > 1 ? "s" : ""} · depuis le {formatDate(u.created_at)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="ghost" disabled={protectedAdmin || pending} onClick={() => setEditing(u)} icon={<Pencil className="size-4" />}>
                  Modifier
                </Button>
                <Button size="sm" variant="ghost" disabled={!u.active || pending} onClick={() => run(() => sendPasswordReset(u.id))} icon={<KeyRound className="size-4" />}>
                  Mot de passe
                </Button>
                <ConfirmButton
                  size="sm"
                  variant="ghost"
                  disabled={self || protectedAdmin}
                  confirmVariant={u.active ? "danger" : "primary"}
                  icon={<Power className="size-4" />}
                  title={u.active ? `Désactiver ${name} ?` : `Réactiver ${name} ?`}
                  description={u.active ? "La personne ne pourra plus se connecter. Ses tickets restent visibles." : "La personne pourra de nouveau se connecter."}
                  confirmLabel={u.active ? "Désactiver" : "Réactiver"}
                  onConfirm={async () => {
                    const r = await setUserActive(u.id, !u.active);
                    if (r.ok) router.refresh();
                    return r;
                  }}
                >
                  {u.active ? "Désactiver" : "Réactiver"}
                </ConfirmButton>
                <ConfirmButton
                  size="sm"
                  variant="ghost"
                  className="text-danger"
                  disabled={self || protectedAdmin}
                  icon={<Trash2 className="size-4" />}
                  title={`Supprimer le compte de ${name} ?`}
                  description="Action définitive. Ses tickets et son historique sont conservés. Pour une absence temporaire, préférez « Désactiver »."
                  confirmLabel="Supprimer définitivement"
                  ariaLabel={`Supprimer ${name}`}
                  onConfirm={async () => {
                    const r = await deleteUser(u.id);
                    if (r.ok) router.refresh();
                    return r;
                  }}
                />
              </div>
            </li>
          );
        })}
        {filtered.length === 0 && <li className="py-8 text-center text-sm text-subtle">Aucun compte.</li>}
      </ul>

      {editing && (
        <UserModal
          key={editing === "new" ? "new" : editing.id}
          user={editing === "new" ? null : editing}
          workshops={workshops}
          canAdmin={currentUser.isAdmin}
          isSelf={editing !== "new" && editing.id === currentUser.id}
          onClose={() => setEditing(null)}
        />
      )}
    </Section>
  );
}

function UserModal({
  user,
  workshops,
  canAdmin,
  isSelf,
  onClose,
}: {
  user: U | null;
  workshops: { id: string; name: string }[];
  canAdmin: boolean;
  isSelf: boolean;
  onClose: () => void;
}) {
  const [v, setV] = useState<UserInput>({
    first_name: user?.first_name ?? "",
    last_name: user?.last_name ?? "",
    email: user?.email ?? "",
    role: user?.role ?? "operateur",
    workshop_id: user?.workshop_id ?? null,
    can_manage_settings: user?.can_manage_settings ?? false,
  });
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (p: Partial<UserInput>) => setV((x) => ({ ...x, ...p }));

  function save() {
    start(async () => {
      const r = user ? await updateUser(user.id, v) : await createUser(v);
      if (!r.ok) return void toast.error(r.error);
      toast.success(r.message);
      router.refresh();
      onClose();
    });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={user ? "Modifier le compte" : "Ajouter un compte"}
      description={user ? user.email : "Un e-mail d'invitation sera envoyé pour créer le mot de passe."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button loading={pending} onClick={save}>
            {user ? "Enregistrer" : "Créer et inviter"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Prénom" htmlFor="u-first" required>
          <Input id="u-first" value={v.first_name} onChange={(e) => set({ first_name: e.target.value })} />
        </Field>
        <Field label="Nom" htmlFor="u-last" required>
          <Input id="u-last" value={v.last_name} onChange={(e) => set({ last_name: e.target.value })} />
        </Field>
        {!user && (
          <Field label="E-mail" htmlFor="u-email" required className="sm:col-span-2">
            <Input id="u-email" type="email" value={v.email} onChange={(e) => set({ email: e.target.value })} />
          </Field>
        )}
        <Field label="Rôle" htmlFor="u-role" required hint={isSelf ? "Vous ne pouvez pas changer votre propre rôle." : undefined}>
          <Select id="u-role" value={v.role} disabled={isSelf} onChange={(e) => set({ role: e.target.value as Role })}>
            {ROLES.filter((r) => r !== "admin" || canAdmin).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Atelier" htmlFor="u-ws">
          <Select id="u-ws" value={v.workshop_id ?? ""} onChange={(e) => set({ workshop_id: e.target.value || null })}>
            <option value="">—</option>
            {workshops.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
        </Field>
        {v.role === "methode" && (
          <div className="rounded-md border border-line bg-sunken/60 p-4 sm:col-span-2">
            <Switch
              checked={v.can_manage_settings}
              disabled={!canAdmin}
              onChange={(b) => set({ can_manage_settings: b })}
              label="Droit « Paramètres »"
              description={canAdmin ? "Autorise l'accès à cette rubrique." : "Seul un administrateur peut accorder ce droit."}
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
