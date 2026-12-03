"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { deleteRegisterRow, saveRegisterRow, type RegisterTable } from "@/app/(app)/methode/indicateurs/actions";
import { useRun } from "@/components/settings/use-run";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";

export type Tone = "ok" | "warn" | "ko" | "muted" | "info";
export type RegisterCell = { text: string; tone?: Tone; mono?: boolean };
export type RegisterRow = { id: string; cells: Record<string, RegisterCell>; values: Record<string, string | number | null>; search: string; machineId?: string | null };
export type RegisterColumn = { key: string; label: string; align?: "right" | "center"; className?: string };
export type RegisterField = {
  key: string;
  label: string;
  type: "text" | "textarea" | "date" | "number" | "select";
  options?: { id: string; label: string }[];
  required?: boolean;
  wide?: boolean;
  hint?: string;
  placeholder?: string;
};

const TONES: Record<Tone, string> = {
  ok: "border-success/45 bg-success/[0.08] text-fg [--sw:var(--success)]",
  warn: "border-warning/50 bg-warning/[0.08] text-fg [--sw:var(--warning)]",
  ko: "border-danger/45 bg-danger/[0.08] text-fg [--sw:var(--danger)]",
  muted: "border-line text-subtle [--sw:var(--line-strong)]",
  info: "border-[var(--primary)]/40 bg-[var(--primary)]/[0.07] text-fg [--sw:var(--primary)]",
};

/** Registre de saisie (onglets Délai, Qualité, Réactivité, Non-conformités du classeur). */
export function RegisterEditor({
  table,
  title,
  description,
  columns,
  rows,
  fields,
  machines,
  addLabel,
  summary,
  prefill,
  canEdit,
}: {
  table: RegisterTable;
  title: string;
  description: string;
  columns: RegisterColumn[];
  rows: RegisterRow[];
  fields: RegisterField[];
  machines?: { id: string; label: string }[];
  addLabel: string;
  summary?: string;
  prefill?: Record<string, string | number | null> | null;
  canEdit: boolean;
}) {
  const [q, setQ] = useState("");
  const [machine, setMachine] = useState("");
  const [editing, setEditing] = useState<RegisterRow | "new" | null>(null);
  const [initial, setInitial] = useState<Record<string, string | number | null> | null>(null);

  useEffect(() => {
    if (prefill && canEdit) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInitial(prefill);
      setEditing("new");
    }
  }, [prefill, canEdit]);

  const shown = useMemo(
    () => rows.filter((r) => (!machine || r.machineId === machine) && (!q || r.search.toLowerCase().includes(q.toLowerCase()))),
    [rows, q, machine],
  );

  return (
    <section className="glass rounded-xl p-5 sm:p-6">
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-fg">{title}</h2>
          <p className="mt-1 max-w-3xl text-[13.5px] text-muted">{description}</p>
          {summary && <p className="mt-2 font-mono text-[11.5px] text-brand">{summary}</p>}
        </div>
        {canEdit && (
          <Button
            onClick={() => {
              setInitial(null);
              setEditing("new");
            }}
            icon={<Plus className="size-4" />}
          >
            {addLabel}
          </Button>
        )}
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher…" className="h-10 pl-10" aria-label="Rechercher" />
        </div>
        {machines && machines.length > 0 && (
          <Select value={machine} onChange={(e) => setMachine(e.target.value)} className="h-10 sm:w-56" aria-label="Machine">
            <option value="">Toutes les machines</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </Select>
        )}
      </div>

      <div className="overflow-x-auto rounded-md border border-line">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-sunken">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={cn("px-3 py-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-subtle", c.align === "right" && "text-right", c.align === "center" && "text-center")}>
                  {c.label}
                </th>
              ))}
              {canEdit && <th className="w-24 px-3 py-2.5" aria-label="Actions" />}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="border-t border-line transition-colors hover:bg-sunken/60">
                {columns.map((c) => {
                  const cell = r.cells[c.key];
                  return (
                    <td key={c.key} className={cn("px-3 py-2.5 align-top text-fg", c.align === "right" && "text-right font-mono text-[12.5px] tabular-nums", c.align === "center" && "text-center", c.className)}>
                      {!cell || !cell.text ? (
                        <span className="text-subtle">–</span>
                      ) : cell.tone ? (
                        <span className={cn("inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-sm border px-2 font-mono text-[10.5px] uppercase tracking-[0.06em]", TONES[cell.tone])}>
                          <span className="size-[6px] bg-[var(--sw)]" aria-hidden />
                          {cell.text}
                        </span>
                      ) : (
                        <span className={cn(cell.mono && "font-mono text-xs")}>{cell.text}</span>
                      )}
                    </td>
                  );
                })}
                {canEdit && (
                  <td className="whitespace-nowrap px-2 py-1.5 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setInitial(null);
                        setEditing(r);
                      }}
                      icon={<Pencil className="size-4" />}
                      aria-label="Modifier"
                    />
                    <ConfirmButton
                      size="sm"
                      icon={<Trash2 className="size-4 text-danger" />}
                      ariaLabel="Supprimer"
                      title="Supprimer cette ligne ?"
                      description="Elle ne sera plus comptée dans les indicateurs."
                      confirmLabel="Supprimer"
                      onConfirm={() => deleteRegisterRow(table, r.id)}
                    />
                  </td>
                )}
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-3 py-10 text-center text-subtle">
                  Aucune ligne{q || machine ? " ne correspond aux filtres" : ""}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-subtle">
        {shown.length} ligne{shown.length > 1 ? "s" : ""}
        {shown.length !== rows.length ? ` sur ${rows.length}` : ""}
      </p>

      {editing && (
        <RowModal
          key={editing === "new" ? "new" : editing.id}
          table={table}
          title={editing === "new" ? addLabel : `Modifier – ${title}`}
          fields={fields}
          row={editing === "new" ? null : editing}
          initial={initial}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function RowModal({
  table,
  title,
  fields,
  row,
  initial,
  onClose,
}: {
  table: RegisterTable;
  title: string;
  fields: RegisterField[];
  row: RegisterRow | null;
  initial: Record<string, string | number | null> | null;
  onClose: () => void;
}) {
  const { pending, run } = useRun();
  const [v, setV] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.key, String((row?.values[f.key] ?? initial?.[f.key] ?? "") as string | number)])),
  );

  function submit() {
    const out: Record<string, unknown> = {};
    const anomalies: Record<string, number> = {};
    for (const f of fields) {
      const raw = v[f.key]?.trim() ?? "";
      if (f.key.startsWith("anomaly:")) {
        if (raw) anomalies[f.key.slice(8)] = Number(raw);
        continue;
      }
      out[f.key] = f.type === "number" ? (raw === "" ? null : Number(raw)) : raw === "" ? null : raw;
    }
    if (fields.some((f) => f.key.startsWith("anomaly:"))) out.anomalies = anomalies;
    run(() => saveRegisterRow(table, row?.id ?? null, out), onClose);
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button loading={pending} onClick={submit}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => {
          const id = `rf-${f.key.replace(":", "-")}`;
          const value = v[f.key] ?? "";
          const set = (val: string) => setV((x) => ({ ...x, [f.key]: val }));
          return (
            <Field key={f.key} label={f.label} htmlFor={id} required={f.required} hint={f.hint} className={f.wide ? "sm:col-span-2" : undefined}>
              {f.type === "select" ? (
                <Select id={id} value={value} onChange={(e) => set(e.target.value)}>
                  <option value="">{f.required ? "— Choisir —" : "—"}</option>
                  {f.options?.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              ) : f.type === "textarea" ? (
                <Textarea id={id} rows={3} value={value} placeholder={f.placeholder} onChange={(e) => set(e.target.value)} />
              ) : (
                <Input
                  id={id}
                  type={f.type === "date" ? "date" : f.type === "number" ? "number" : "text"}
                  min={f.type === "number" ? 0 : undefined}
                  inputMode={f.type === "number" ? "numeric" : undefined}
                  value={value}
                  placeholder={f.placeholder}
                  onChange={(e) => set(e.target.value)}
                />
              )}
            </Field>
          );
        })}
      </div>
    </Modal>
  );
}
