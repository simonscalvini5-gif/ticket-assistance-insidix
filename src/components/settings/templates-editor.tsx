"use client";

import { ChevronDown, Eye, Send } from "lucide-react";
import { useRef, useState } from "react";
import { saveTemplate, sendTestEmail } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Switch, Textarea } from "@/components/ui/form";
import { renderTemplate, VARIABLE_HELP } from "@/lib/email/render";
import { SAMPLE_VARS } from "@/lib/email/samples";
import { cn } from "@/lib/utils";
import { Section } from "./section";
import { useRun } from "./use-run";

type T = { key: string; label: string; description: string | null; subject: string; body: string; enabled: boolean; variables: string[] };

export function TemplatesEditor({ items, alwaysOn }: { items: T[]; alwaysOn: string[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Section
      title="Modèles d'e-mails et notifications"
      description="Modifiez l'objet et le texte de chaque e-mail. Cliquez sur une variable pour l'insérer : elle sera remplacée automatiquement (ex. {numero} → TDM-2026-0042). Désactivez une notification pour ne plus l'envoyer."
    >
      <ul className="space-y-3">
        {items.map((t) => (
          <li key={t.key} className="rounded-2xl bg-surface-strong/80 ring-1 ring-line">
            <button type="button" onClick={() => setOpen(open === t.key ? null : t.key)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left" aria-expanded={open === t.key}>
              <span className={cn("size-2.5 shrink-0 rounded-full", t.enabled || alwaysOn.includes(t.key) ? "bg-emerald-500" : "bg-slate-400")} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-fg">{t.label}</span>
                <span className="block truncate text-sm text-subtle">{t.description}</span>
              </span>
              <ChevronDown className={cn("size-5 text-subtle transition", open === t.key && "rotate-180")} />
            </button>
            {open === t.key && <TemplateForm template={t} locked={alwaysOn.includes(t.key)} />}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function TemplateForm({ template, locked }: { template: T; locked: boolean }) {
  const { pending, run } = useRun();
  const [v, setV] = useState({ subject: template.subject, body: template.body, enabled: template.enabled });
  const [preview, setPreview] = useState(false);
  const [focus, setFocus] = useState<"subject" | "body">("body");
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  function insert(variable: string) {
    const token = `{${variable}}`;
    const el = focus === "subject" ? subjectRef.current : bodyRef.current;
    const key = focus;
    const value = v[key];
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + token + value.slice(end);
    setV({ ...v, [key]: next });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  const sample = { ...SAMPLE_VARS, site: "TDM Assistance" };

  return (
    <div className="space-y-4 border-t border-line px-4 py-4">
      <Switch
        checked={locked || v.enabled}
        disabled={locked}
        onChange={(b) => setV({ ...v, enabled: b })}
        label="Notification activée"
        description={locked ? "E-mail indispensable : toujours envoyé." : undefined}
      />
      <Field label="Objet" htmlFor={`s-${template.key}`} required>
        <Input id={`s-${template.key}`} ref={subjectRef} value={v.subject} onFocus={() => setFocus("subject")} onChange={(e) => setV({ ...v, subject: e.target.value })} />
      </Field>
      <Field label="Texte" htmlFor={`b-${template.key}`} required>
        <Textarea id={`b-${template.key}`} ref={bodyRef} rows={10} value={v.body} onFocus={() => setFocus("body")} onChange={(e) => setV({ ...v, body: e.target.value })} className="font-mono text-sm" />
      </Field>
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-subtle">Variables disponibles (insérées dans le champ « {focus === "subject" ? "Objet" : "Texte"} »)</p>
        <div className="flex flex-wrap gap-1.5">
          {template.variables.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => insert(name)}
              title={VARIABLE_HELP[name]}
              className="rounded-lg bg-brand/10 px-2 py-1 font-mono text-xs font-semibold text-brand transition hover:bg-brand hover:text-white"
            >
              {`{${name}}`}
            </button>
          ))}
        </div>
      </div>
      {preview && (
        <div className="rounded-2xl bg-white p-5 text-slate-900 shadow-inner ring-1 ring-line">
          <p className="mb-3 border-b border-slate-200 pb-2 text-sm">
            <span className="text-slate-500">Objet : </span>
            <strong>{renderTemplate(v.subject, sample)}</strong>
          </p>
          <p className="whitespace-pre-line text-sm leading-relaxed">{renderTemplate(v.body, sample)}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button loading={pending} onClick={() => run(() => saveTemplate(template.key, v))}>
          Enregistrer
        </Button>
        <Button variant="secondary" onClick={() => setPreview((p) => !p)} icon={<Eye className="size-4" />}>
          {preview ? "Masquer l'aperçu" : "Aperçu"}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => run(() => sendTestEmail(v))} icon={<Send className="size-4" />}>
          M&apos;envoyer un test
        </Button>
      </div>
    </div>
  );
}
