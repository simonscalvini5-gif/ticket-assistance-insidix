"use client";

import { Eye, EyeOff, Lightbulb, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteListItem, reorderList, saveListItem, setListItemHidden } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DynamicIcon, ICON_NAMES } from "@/components/ui/dynamic-icon";
import { Field, Input, Switch } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";
import { Section } from "./section";
import { SortableList } from "./sortable";
import { useRun } from "./use-run";

type T = { id: string; label: string; description: string | null; icon: string; color: string; is_suggestion: boolean; hidden: boolean };

const PRESET_COLORS = ["#e11d48", "#dc2626", "#ea580c", "#d97706", "#ca8a04", "#16a34a", "#0d9488", "#0891b2", "#2563eb", "#4f46e5", "#7c3aed", "#c026d3", "#475569"];

export function TypesEditor({ items }: { items: T[] }) {
  const { pending, run } = useRun();
  const [editing, setEditing] = useState<T | "new" | null>(null);
  return (
    <Section
      title="Types de demande"
      description="Cartes proposées à l'étape 1. Un type « suggestion » affiche les champs dédiés (situation actuelle, amélioration, gain) au lieu du constat."
      actions={
        <Button onClick={() => setEditing("new")} icon={<Plus className="size-4" />}>
          Ajouter un type
        </Button>
      }
    >
      <SortableList
        items={items}
        disabled={pending}
        onCommit={(ids) => run(() => reorderList("request_types", ids))}
        render={(t) => (
          <div className={cn("flex items-center gap-3", t.hidden && "opacity-55")}>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: t.color }}>
              <DynamicIcon name={t.icon} className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-semibold text-fg">
                {t.label}
                {t.is_suggestion && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <Lightbulb className="size-3" /> Suggestion
                  </span>
                )}
              </p>
              {t.description && <p className="truncate text-sm text-subtle">{t.description}</p>}
            </div>
            <Button size="sm" variant="ghost" onClick={() => setEditing(t)} icon={<Pencil className="size-4" />} aria-label={`Modifier ${t.label}`} />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => run(() => setListItemHidden("request_types", t.id, !t.hidden))}
              icon={t.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              aria-label={t.hidden ? "Afficher" : "Masquer"}
            />
            <ConfirmButton
              size="sm"
              icon={<Trash2 className="size-4 text-rose-600" />}
              ariaLabel={`Supprimer ${t.label}`}
              title={`Supprimer « ${t.label} » ?`}
              description="Impossible si des tickets utilisent ce type : masquez-le dans ce cas."
              confirmLabel="Supprimer"
              onConfirm={() => deleteListItem("request_types", t.id)}
            />
          </div>
        )}
      />
      {editing && <TypeModal type={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}

function TypeModal({ type, onClose }: { type: T | null; onClose: () => void }) {
  const { pending, run } = useRun();
  const [v, setV] = useState({
    label: type?.label ?? "",
    description: type?.description ?? "",
    icon: type?.icon ?? "wrench",
    color: type?.color ?? "#2563eb",
    is_suggestion: type?.is_suggestion ?? false,
  });
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={type ? "Modifier le type" : "Nouveau type de demande"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button loading={pending} onClick={() => run(() => saveListItem("request_types", type?.id ?? null, { ...v, description: v.description || null }), onClose)}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-4 rounded-2xl bg-sunken p-4">
          <span className="grid size-14 place-items-center rounded-2xl text-white shadow-lg" style={{ backgroundColor: v.color }}>
            <DynamicIcon name={v.icon} className="size-7" />
          </span>
          <div>
            <p className="font-bold text-fg">{v.label || "Aperçu"}</p>
            <p className="text-sm text-subtle">{v.description || "Description courte"}</p>
          </div>
        </div>
        <Field label="Libellé" htmlFor="t-label" required>
          <Input id="t-label" value={v.label} maxLength={80} onChange={(e) => setV({ ...v, label: e.target.value })} />
        </Field>
        <Field label="Description courte" htmlFor="t-desc">
          <Input id="t-desc" value={v.description} maxLength={200} onChange={(e) => setV({ ...v, description: e.target.value })} />
        </Field>
        <Field label="Couleur" required>
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setV({ ...v, color: c })}
                className={cn("size-9 rounded-xl ring-offset-2 ring-offset-bg transition", v.color === c && "ring-2 ring-fg")}
                style={{ backgroundColor: c }}
                aria-label={`Couleur ${c}`}
              />
            ))}
            <input type="color" value={v.color} onChange={(e) => setV({ ...v, color: e.target.value })} className="size-9 cursor-pointer rounded-xl border border-line bg-transparent" aria-label="Couleur personnalisée" />
          </div>
        </Field>
        <Field label="Icône" required>
          <div className="scroll-thin grid max-h-52 grid-cols-7 gap-1.5 overflow-y-auto sm:grid-cols-10">
            {ICON_NAMES.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setV({ ...v, icon: name })}
                title={name}
                className={cn("grid aspect-square place-items-center rounded-xl ring-1 transition", v.icon === name ? "bg-brand text-white ring-brand" : "bg-surface-strong text-muted ring-line hover:text-fg")}
              >
                <DynamicIcon name={name} className="size-5" />
              </button>
            ))}
          </div>
        </Field>
        <Switch checked={v.is_suggestion} onChange={(b) => setV({ ...v, is_suggestion: b })} label="Type « suggestion d'amélioration »" description="Affiche les champs de suggestion au lieu du constat et de l'impact." />
      </div>
    </Modal>
  );
}
