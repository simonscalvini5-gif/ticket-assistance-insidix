"use client";

import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteListItem, reorderList, saveListItem, setListItemHidden, type ListTable } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input, Select } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { Section } from "./section";
import { SortableList } from "./sortable";
import { useRun } from "./use-run";

type Item = { id: string; name: string; hidden: boolean; parent: string | null };
type Parent = { key: "workshop_id" | "workstation_id"; label: string; options: { id: string; label: string }[] };

/** Liste simple : ajouter, renommer, réordonner, masquer, supprimer (si inutilisé). */
export function ListEditor({
  table,
  title,
  description,
  items,
  parent,
  field = "name",
  extra,
}: {
  table: ListTable;
  title: string;
  description: string;
  items: Item[];
  parent?: Parent;
  field?: "name" | "label";
  /** Valeurs fixes ajoutées à chaque enregistrement (ex. { list: "version" }) */
  extra?: Record<string, string>;
}) {
  const { pending, run } = useRun();
  const [filter, setFilter] = useState("");
  const [newName, setNewName] = useState("");
  const [newParent, setNewParent] = useState<string>("");
  const shown = parent && filter ? items.filter((i) => (filter === "none" ? !i.parent : i.parent === filter)) : items;

  const values = (name: string, parentId: string | null) => ({ ...(extra ?? {}), ...(parent ? { [field]: name, [parent.key]: parentId } : { [field]: name }) });

  function add() {
    if (!newName.trim()) return;
    run(() => saveListItem(table, null, values(newName, newParent || null)), () => setNewName(""));
  }

  return (
    <Section title={title} description={description}>
      {parent && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-sm font-semibold text-subtle">Afficher :</span>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 max-w-xs text-sm" aria-label={`Filtrer par ${parent.label}`}>
            <option value="">Tous</option>
            <option value="none">Communs</option>
            {parent.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
      )}

      <SortableList
        items={shown}
        disabled={pending}
        onCommit={(ids) => run(() => reorderList(table, ids))}
        render={(item) => (
          <div className={cn("flex flex-col gap-2 sm:flex-row sm:items-center", item.hidden && "opacity-55")}>
            <Input
              defaultValue={item.name}
              aria-label="Nom"
              className="h-10 flex-1 text-[15px]"
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== item.name) run(() => saveListItem(table, item.id, values(v, item.parent)));
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
            {parent && (
              <Select
                value={item.parent ?? ""}
                aria-label={parent.label}
                className="h-10 text-sm sm:w-56"
                onChange={(e) => run(() => saveListItem(table, item.id, values(item.name, e.target.value || null)))}
              >
                <option value="">— Commun —</option>
                {parent.options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => run(() => setListItemHidden(table, item.id, !item.hidden))}
                icon={item.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                aria-label={item.hidden ? "Afficher" : "Masquer"}
              >
                {item.hidden ? "Masqué" : "Visible"}
              </Button>
              <ConfirmButton
                size="sm"
                variant="ghost"
                icon={<Trash2 className="size-4 text-danger" />}
                ariaLabel={`Supprimer ${item.name}`}
                title={`Supprimer « ${item.name} » ?`}
                description="Impossible si l'élément est utilisé par des tickets : masquez-le dans ce cas."
                confirmLabel="Supprimer"
                onConfirm={() => deleteListItem(table, item.id)}
              />
            </div>
          </div>
        )}
      />
      {shown.length === 0 && <p className="py-6 text-center text-sm text-subtle">Aucun élément.</p>}

      <div className="mt-4 flex flex-col gap-2 rounded-md border border-dashed border-line-strong p-3 sm:flex-row">
        <Input value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Nouvel élément…" className="h-11 flex-1" aria-label="Nouvel élément" />
        {parent && (
          <Select value={newParent} onChange={(e) => setNewParent(e.target.value)} className="h-11 sm:w-56" aria-label={parent.label}>
            <option value="">— Commun —</option>
            {parent.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        )}
        <Button onClick={add} loading={pending} disabled={!newName.trim()} icon={<Plus className="size-4" />}>
          Ajouter
        </Button>
      </div>
    </Section>
  );
}
