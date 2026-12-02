"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteContact, saveContact } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Section } from "./section";
import { useRun } from "./use-run";

type C = { id: string; name: string; email: string; organization: string | null; category: string; phone: string | null; notes: string | null };
const CATS: Record<string, string> = { interne: "Interne", fournisseur: "Fournisseur", maintenance: "Maintenance", autre: "Autre" };

export function ContactsEditor({ items }: { items: C[] }) {
  const [editing, setEditing] = useState<C | "new" | null>(null);
  return (
    <Section
      title="Carnet de contacts"
      description="Personnes proposées dans « Demander des infos » et « Transférer » : collègues, fournisseurs, maintenance."
      actions={
        <Button variant="secondary" onClick={() => setEditing("new")} icon={<Plus className="size-4" />}>
          Ajouter un contact
        </Button>
      }
    >
      <ul className="grid gap-2 md:grid-cols-2">
        {items.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-surface-strong/80 p-3 ring-1 ring-line">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-fg">{c.name}</p>
              <p className="truncate text-sm text-subtle">
                {c.email} · {CATS[c.category] ?? c.category}
                {c.organization ? ` · ${c.organization}` : ""}
              </p>
            </div>
            <Button size="sm" variant="ghost" icon={<Pencil className="size-4" />} onClick={() => setEditing(c)} aria-label={`Modifier ${c.name}`} />
            <ConfirmButton size="sm" icon={<Trash2 className="size-4 text-rose-600" />} ariaLabel={`Supprimer ${c.name}`} title={`Supprimer ${c.name} ?`} confirmLabel="Supprimer" onConfirm={() => deleteContact(c.id)} />
          </li>
        ))}
        {items.length === 0 && <p className="text-sm text-subtle">Aucun contact.</p>}
      </ul>
      {editing && <ContactModal contact={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}

function ContactModal({ contact, onClose }: { contact: C | null; onClose: () => void }) {
  const { pending, run } = useRun();
  const [v, setV] = useState({
    name: contact?.name ?? "",
    email: contact?.email ?? "",
    organization: contact?.organization ?? "",
    category: (contact?.category ?? "interne") as "interne",
    phone: contact?.phone ?? "",
    notes: contact?.notes ?? "",
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={contact ? "Modifier le contact" : "Nouveau contact"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button loading={pending} onClick={() => run(() => saveContact(contact?.id ?? null, { ...v, organization: v.organization || null, phone: v.phone || null, notes: v.notes || null }), onClose)}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom" htmlFor="c-name" required>
          <Input id="c-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </Field>
        <Field label="E-mail" htmlFor="c-email" required>
          <Input id="c-email" type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        </Field>
        <Field label="Catégorie" htmlFor="c-cat" required>
          <Select id="c-cat" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value as "interne" })}>
            {Object.entries(CATS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Entreprise / service" htmlFor="c-org">
          <Input id="c-org" value={v.organization} onChange={(e) => setV({ ...v, organization: e.target.value })} />
        </Field>
        <Field label="Téléphone" htmlFor="c-phone">
          <Input id="c-phone" type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </Field>
        <Field label="Notes" htmlFor="c-notes" className="sm:col-span-2">
          <Textarea id="c-notes" rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}
