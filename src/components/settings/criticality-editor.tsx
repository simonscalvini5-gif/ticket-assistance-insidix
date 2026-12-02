"use client";

import { Eye, EyeOff, Plus, Save, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteListItem, reorderList, saveListItem, setListItemHidden } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input, Select } from "@/components/ui/form";
import { formatDuration } from "@/lib/format";
import { cn, readableTextColor } from "@/lib/utils";
import { Section } from "./section";
import { SortableList } from "./sortable";
import { useRun } from "./use-run";

type Level = { id: string; label: string; description: string | null; emoji: string | null; color: string; target_minutes: number; hidden: boolean };

const UNITS = [
  { value: 1, label: "minutes" },
  { value: 60, label: "heures" },
  { value: 1440, label: "jours" },
  { value: 10080, label: "semaines" },
];

function split(minutes: number) {
  const unit = [...UNITS].reverse().find((u) => minutes % u.value === 0) ?? UNITS[0];
  return { amount: minutes / unit.value, unit: unit.value };
}

export function CriticalityEditor({ items }: { items: Level[] }) {
  const { pending, run } = useRun();
  return (
    <Section
      title="Criticité et délais cibles"
      description="Le premier niveau est considéré comme « critique » dans le dashboard. Le délai cible fixe l'échéance de chaque ticket (recalculée si la criticité change)."
      actions={
        <Button
          variant="secondary"
          loading={pending}
          icon={<Plus className="size-4" />}
          onClick={() => run(() => saveListItem("criticality_levels", null, { label: "Nouveau niveau", description: null, emoji: "⚪", color: "#64748b", target_minutes: 1440 }))}
        >
          Ajouter un niveau
        </Button>
      }
    >
      <SortableList items={items} disabled={pending} onCommit={(ids) => run(() => reorderList("criticality_levels", ids))} render={(l) => <LevelRow level={l} />} />
    </Section>
  );
}

function LevelRow({ level }: { level: Level }) {
  const { pending, run } = useRun();
  const init = split(level.target_minutes);
  const [v, setV] = useState({ label: level.label, description: level.description ?? "", emoji: level.emoji ?? "", color: level.color, amount: init.amount, unit: init.unit });
  const minutes = Math.round(v.amount * v.unit);
  const dirty =
    v.label !== level.label || v.description !== (level.description ?? "") || v.emoji !== (level.emoji ?? "") || v.color !== level.color || minutes !== level.target_minutes;

  return (
    <div className={cn("grid gap-3 py-1 lg:grid-cols-[auto_1fr_auto]", level.hidden && "opacity-55")}>
      <div className="flex items-center gap-2">
        <span className="grid size-12 place-items-center rounded-2xl text-xl font-bold shadow" style={{ backgroundColor: v.color, color: readableTextColor(v.color) }}>
          {v.emoji || "●"}
        </span>
        <input type="color" value={v.color} onChange={(e) => setV({ ...v, color: e.target.value })} className="size-10 cursor-pointer rounded-xl border border-line bg-transparent" aria-label="Couleur" />
        <Input value={v.emoji} onChange={(e) => setV({ ...v, emoji: e.target.value })} className="h-10 w-16 text-center" aria-label="Emoji" maxLength={8} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} className="h-10 font-semibold" aria-label="Libellé" maxLength={40} />
        <div className="flex gap-2">
          <Input type="number" min={1} value={v.amount} onChange={(e) => setV({ ...v, amount: Math.max(1, Number(e.target.value) || 1) })} className="h-10 w-24" aria-label="Délai cible" />
          <Select value={v.unit} onChange={(e) => setV({ ...v, unit: Number(e.target.value) })} className="h-10 flex-1" aria-label="Unité">
            {UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </Select>
        </div>
        <Input value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} className="h-10 sm:col-span-2" placeholder="Description (ex. : production arrêtée)" aria-label="Description" maxLength={200} />
      </div>
      <div className="flex items-center gap-1 lg:flex-col lg:items-end">
        <Button
          size="sm"
          disabled={!dirty}
          loading={pending}
          icon={<Save className="size-4" />}
          onClick={() => run(() => saveListItem("criticality_levels", level.id, { label: v.label, description: v.description || null, emoji: v.emoji || null, color: v.color, target_minutes: minutes }))}
        >
          {dirty ? "Enregistrer" : formatDuration(level.target_minutes)}
        </Button>
        <div className="flex">
          <Button size="sm" variant="ghost" onClick={() => run(() => setListItemHidden("criticality_levels", level.id, !level.hidden))} icon={level.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />} aria-label={level.hidden ? "Afficher" : "Masquer"} />
          <ConfirmButton
            size="sm"
            icon={<Trash2 className="size-4 text-rose-600" />}
            ariaLabel={`Supprimer ${level.label}`}
            title={`Supprimer « ${level.label} » ?`}
            description="Impossible si des tickets ont cette criticité : masquez-la dans ce cas."
            confirmLabel="Supprimer"
            onConfirm={() => deleteListItem("criticality_levels", level.id)}
          />
        </div>
      </div>
    </div>
  );
}
