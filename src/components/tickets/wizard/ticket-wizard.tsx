"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, CircleCheckBig, House, LoaderCircle, Pencil, RotateCcw, Send, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createTicket, finalizeTicketCreation } from "@/app/(app)/tickets/nouveau/actions";
import { Button, LinkButton } from "@/components/ui/button";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { TypeTileButton } from "@/components/tickets/type-tile";
import { formatDateTime, formatDuration } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import {
  activeSteps,
  emptyDraft,
  fieldOptions,
  isFieldApplicable,
  isSystemField,
  STEP_LABELS,
  validateDraft,
  type FormField,
  type TicketDraft,
  type WizardStep,
} from "@/lib/tickets/form";
import { FREQUENCY_LABELS, GAIN_LABELS } from "@/lib/tickets/status";
import { uploadAttachment, type LocalFile } from "@/lib/tickets/upload";
import { cn } from "@/lib/utils";
import { FieldRenderer, type WizardLists } from "./field-renderer";

export type WizardType = { id: string; code: string; label: string; description: string | null; icon: string; color: string; is_suggestion: boolean };
export type WizardCriticality = { id: string; code: string; label: string; description: string | null; emoji: string | null; color: string; target_minutes: number };

type Props = WizardLists & {
  userId: string;
  types: WizardType[];
  criticalities: WizardCriticality[];
  fields: FormField[];
  defaults: Pick<TicketDraft, "workshop_id" | "workstation_id" | "machine_id" | "version_id" | "requesting_service_id">;
  preselectedTypeId?: string | null;
};

type Phase = "edit" | "creating" | "uploading" | "notifying" | "done";

const DRAFT_TTL = 24 * 3600_000;

export function TicketWizard(props: Props) {
  const { types, criticalities, fields, userId } = props;
  const router = useRouter();
  const draftKey = `tdm-brouillon-${userId}`;
  const lists: WizardLists = { versions: props.versions, services: props.services, workshops: props.workshops, workstations: props.workstations, machines: props.machines };

  const [draft, setDraft] = useState<TicketDraft>(() => ({
    ...emptyDraft(),
    ...props.defaults,
    request_type_id: props.preselectedTypeId ?? null,
    criticality_id: props.preselectedTypeId && types.find((t) => t.id === props.preselectedTypeId)?.is_suggestion ? (criticalities.at(-1)?.id ?? null) : null,
  }));
  const [files, setFiles] = useState<Record<string, LocalFile[]>>({});
  const [stepIndex, setStepIndex] = useState(props.preselectedTypeId ? 1 : 0);
  const [direction, setDirection] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>("edit");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [created, setCreated] = useState<{ number: string; failed: number } | null>(null);
  const [restored, setRestored] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const type = types.find((t) => t.id === draft.request_type_id) ?? null;
  const isSuggestion = type?.is_suggestion ?? false;
  const steps = useMemo(() => activeSteps(fields, isSuggestion), [fields, isSuggestion]);
  const step: WizardStep = steps[Math.min(stepIndex, steps.length - 1)];
  const isLast = stepIndex >= steps.length - 1;

  // Restauration d'un brouillon (sans les fichiers)
  useEffect(() => {
    if (props.preselectedTypeId) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as { at: number; draft: TicketDraft; step: number };
      if (Date.now() - saved.at > DRAFT_TTL || !saved.draft?.request_type_id) return;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraft({ ...emptyDraft(), ...saved.draft, file_counts: {} });
      setStepIndex(Math.max(0, saved.step || 0));
      setRestored(true);
    } catch {
      /* brouillon illisible : ignoré */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sauvegarde automatique du brouillon
  useEffect(() => {
    if (phase !== "edit") return;
    const t = setTimeout(() => {
      try {
        if (draft.request_type_id) localStorage.setItem(draftKey, JSON.stringify({ at: Date.now(), draft, step: stepIndex }));
      } catch {
        /* stockage indisponible */
      }
    }, 400);
    return () => clearTimeout(t);
  }, [draft, stepIndex, phase, draftKey]);

  function update(patch: Partial<TicketDraft>) {
    setDraft((d) => ({ ...d, ...patch }));
    const keys = Object.keys(patch);
    if (keys.some((k) => errors[k])) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !keys.includes(k))));
  }

  function setFieldFiles(key: string, list: LocalFile[]) {
    setFiles((f) => ({ ...f, [key]: list }));
    update({ file_counts: { ...draft.file_counts, [key]: list.length } });
  }

  function goTo(index: number) {
    setDirection(index > stepIndex ? 1 : -1);
    setStepIndex(index);
    setErrors({});
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function stepErrors(s: WizardStep): Record<string, string> {
    if (s === "type") return draft.request_type_id ? {} : { request_type_id: "Choisissez un type de demande." };
    if (s === "criticite") return draft.criticality_id ? {} : { criticality_id: "Choisissez une criticité." };
    return validateDraft(fields, draft, isSuggestion, s);
  }

  function next() {
    const errs = stepErrors(step);
    if (Object.keys(errs).length) {
      setErrors(errs);
      toast.error(Object.values(errs)[0]);
      return;
    }
    if (!isLast) goTo(stepIndex + 1);
  }

  function chooseType(t: WizardType) {
    const patch: Partial<TicketDraft> = { request_type_id: t.id };
    if (t.is_suggestion && !draft.criticality_id) patch.criticality_id = criticalities.at(-1)?.id ?? null;
    update(patch);
    setTimeout(() => goTo(1), 220);
  }

  function chooseCriticality(c: WizardCriticality) {
    update({ criticality_id: c.id });
    setTimeout(() => goTo(2), 220);
  }

  function resetDraft() {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    setDraft({ ...emptyDraft(), ...props.defaults });
    setFiles({});
    setRestored(false);
    goTo(0);
  }

  async function submit() {
    // Vérification de toutes les étapes avant l'envoi
    for (const [i, s] of steps.entries()) {
      const errs = stepErrors(s);
      if (Object.keys(errs).length) {
        goTo(i);
        setErrors(errs);
        toast.error(Object.values(errs)[0]);
        return;
      }
    }
    setPhase("creating");
    const res = await createTicket(draft);
    if (!res.ok || !res.data) {
      setPhase("edit");
      toast.error(res.ok ? "Erreur inattendue." : res.error);
      return;
    }
    const { id, number } = res.data;

    // Envoi des fichiers
    const all = Object.entries(files).flatMap(([key, list]) =>
      list.map((f) => ({ f, key: key === "attachments" ? null : key })).filter(({ key: k }) => {
        const field = fields.find((x) => x.key === (k ?? "attachments"));
        return field ? isFieldApplicable(field, isSuggestion) : false;
      }),
    );
    let failed = 0;
    if (all.length) {
      setPhase("uploading");
      setProgress({ done: 0, total: all.length });
      const supabase = createClient();
      for (const [i, { f, key }] of all.entries()) {
        const r = await uploadAttachment(supabase, id, f, key);
        if (!r.ok) {
          failed++;
          console.error(r.error);
        }
        setProgress({ done: i + 1, total: all.length });
      }
    }

    setPhase("notifying");
    await finalizeTicketCreation(id);
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    setCreated({ number, failed });
    setPhase("done");
    router.refresh();
  }

  // ------------------------------------------------------------------ écran de succès
  if (phase === "done" && created) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-xl py-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="hud mx-auto grid size-24 place-items-center border border-line bg-surface text-success [--hud-color:var(--success)]"
        >
          <CircleCheckBig className="size-12" strokeWidth={1.5} />
        </motion.div>
        <p className="eyebrow mt-8">Ticket enregistré</p>
        <h1 className="mt-2 font-mono text-3xl font-medium tracking-tight text-fg">{created.number}</h1>
        <p className="mt-3 text-base text-muted">Le Bureau Méthode est prévenu. Vous pouvez suivre son avancement depuis votre accueil.</p>
        {created.failed > 0 && (
          <p className="mt-4 flex items-center justify-center gap-2 border border-warning/40 bg-warning/[0.08] px-4 py-3 text-sm font-medium text-fg">
            <TriangleAlert className="size-4" />
            {created.failed} fichier(s) n&apos;ont pas pu être envoyés : ajoutez-les depuis la page du ticket.
          </p>
        )}
        <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <LinkButton href={`/tickets/${created.number}`} size="lg" icon={<ArrowRight className="size-5" />}>
            Voir mon ticket
          </LinkButton>
          <LinkButton href="/accueil" size="lg" variant="secondary" icon={<House className="size-5" />}>
            Retour à l&apos;accueil
          </LinkButton>
        </div>
      </motion.div>
    );
  }

  const busy = phase !== "edit";
  const criticality = criticalities.find((c) => c.id === draft.criticality_id) ?? null;
  const visibleFields = (s: WizardStep) => fields.filter((f) => f.step === s && isFieldApplicable(f, isSuggestion));

  return (
    <div ref={topRef} className="mx-auto max-w-4xl scroll-mt-28">
      {/* Progression */}
      <div className="mb-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="eyebrow">
            Étape <span className="tabular text-fg">{String(stepIndex + 1).padStart(2, "0")}</span> / {String(steps.length).padStart(2, "0")}
            <span className="mx-2 text-line-strong">—</span>
            {STEP_LABELS[step]}
          </p>
          {restored && (
            <button type="button" onClick={resetDraft} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand hover:underline">
              <RotateCcw className="size-3.5" /> Brouillon restauré — recommencer
            </button>
          )}
        </div>
        <ol className="flex gap-[3px]" aria-label="Étapes">
          {steps.map((s, i) => {
            const done = i < stepIndex;
            const current = i === stepIndex;
            return (
              <li key={s} className="flex-1">
                <button
                  type="button"
                  disabled={i > stepIndex || busy}
                  onClick={() => goTo(i)}
                  className="group w-full text-left disabled:cursor-default"
                  aria-current={current ? "step" : undefined}
                >
                  <span className="block h-[4px] overflow-hidden bg-line">
                    <motion.span
                      className="block h-full bg-primary"
                      initial={false}
                      animate={{ width: done || current ? "100%" : "0%" }}
                      transition={{ duration: 0.3 }}
                    />
                  </span>
                  <span
                    className={cn(
                      "mt-2 hidden items-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.08em] sm:flex",
                      current ? "text-fg" : done ? "text-muted group-hover:text-brand" : "text-subtle/70",
                    )}
                  >
                    {done && <Check className="size-3" strokeWidth={2.5} />}
                    {STEP_LABELS[s]}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <AnimatePresence mode="wait" custom={direction} initial={false}>
        <motion.section
          key={step}
          custom={direction}
          initial={{ opacity: 0, x: direction * 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: direction * -24 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {step === "type" && (
            <>
              <StepTitle title="Quel est le type de demande ?" subtitle="Touchez la carte qui correspond le mieux." />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {types.map((t, i) => (
                  <TypeTileButton key={t.id} type={t} index={i} active={draft.request_type_id === t.id} onClick={() => chooseType(t)} />
                ))}
              </div>
            </>
          )}

          {step === "criticite" && (
            <>
              <StepTitle title="Quelle est la criticité ?" subtitle="Le délai cible de traitement dépend de votre choix." />
              <div className="grid gap-3 sm:grid-cols-2">
                {criticalities.map((c, i) => {
                  const active = draft.criticality_id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => chooseCriticality(c)}
                      aria-pressed={active}
                      className={cn(
                        "group relative flex min-h-28 w-full items-stretch overflow-hidden rounded-xl border bg-surface text-left transition-colors",
                        active ? "border-[var(--primary)] shadow-[inset_0_0_0_1px_var(--primary)]" : "border-line hover:border-[var(--primary)]",
                      )}
                    >
                      <span className="w-[6px] shrink-0" style={{ backgroundColor: c.color }} aria-hidden />
                      <span className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-4 sm:p-5">
                        <span className="flex items-start justify-between gap-3">
                          <span>
                            <span className="block text-lg font-semibold text-fg">{c.label}</span>
                            {c.description && <span className="mt-0.5 block text-[13px] text-muted">{c.description}</span>}
                          </span>
                          <span className="tabular font-mono text-[11px] text-subtle">{String(i + 1).padStart(2, "0")}</span>
                        </span>
                        <span className="eyebrow">
                          Délai cible <span className="ml-1 text-fg">{formatDuration(c.target_minutes)}</span>
                        </span>
                      </span>
                      {active && (
                        <span className="absolute bottom-3 right-3 grid size-6 place-items-center bg-primary text-white">
                          <Check className="size-4" strokeWidth={2.5} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {(step === "localisation" || step === "description" || step === "impact") && (
            <>
              <StepTitle
                title={
                  step === "localisation"
                    ? "Où cela se passe-t-il ?"
                    : step === "description"
                      ? isSuggestion
                        ? "Décrivez votre idée"
                        : "Que se passe-t-il ?"
                      : "Quel est l'impact ?"
                }
                subtitle={
                  step === "localisation"
                    ? "Votre atelier est présélectionné : vérifiez puis continuez."
                    : step === "description"
                      ? "Quelques mots suffisent. Les champs marqués * sont obligatoires."
                      : "Ces chiffres alimentent le suivi de l'atelier. Laissez à 0 si vous ne savez pas."
                }
              />
              <div className="glass space-y-7 rounded-xl p-5 sm:p-7">
                {visibleFields(step).map((f) => (
                  <FieldRenderer
                    key={f.key}
                    field={f}
                    draft={draft}
                    update={update}
                    error={errors[f.key]}
                    lists={lists}
                    files={files[f.key] ?? []}
                    setFiles={(l) => setFieldFiles(f.key, l)}
                  />
                ))}
              </div>
            </>
          )}

          {step === "pieces_jointes" && (
            <>
              <StepTitle title="Photos et envoi" subtitle="Ajoutez une photo si possible, vérifiez le récapitulatif puis envoyez." />
              <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
                <div className="glass space-y-7 rounded-xl p-5 sm:p-7">
                  {visibleFields("pieces_jointes").length === 0 && <p className="text-muted">Aucune pièce jointe demandée.</p>}
                  {visibleFields("pieces_jointes").map((f) => (
                    <FieldRenderer
                      key={f.key}
                      field={f}
                      draft={draft}
                      update={update}
                      error={errors[f.key]}
                      lists={lists}
                      files={files[f.key] ?? []}
                      setFiles={(l) => setFieldFiles(f.key, l)}
                    />
                  ))}
                </div>
                <Recap
                  draft={draft}
                  type={type}
                  criticality={criticality}
                  fields={fields}
                  isSuggestion={isSuggestion}
                  lists={lists}
                  fileCount={Object.values(files).reduce((n, l) => n + l.length, 0)}
                  onEdit={(s) => goTo(steps.indexOf(s))}
                  steps={steps}
                />
              </div>
            </>
          )}
        </motion.section>
      </AnimatePresence>

      {/* Navigation */}
      <div className="sticky bottom-0 z-30 -mx-4 mt-10 border-t border-line bg-bg/90 px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:backdrop-blur-none lg:bottom-4">
        <div className="flex items-center gap-3 sm:glass-strong sm:rounded-xl sm:p-2">
          {stepIndex > 0 ? (
            <Button variant="ghost" size="lg" onClick={() => goTo(stepIndex - 1)} disabled={busy} icon={<ArrowLeft className="size-5" />}>
              <span className="hidden sm:inline">Retour</span>
            </Button>
          ) : (
            <LinkButton href="/accueil" variant="ghost" size="lg" icon={<ArrowLeft className="size-5" />}>
              <span className="hidden sm:inline">Annuler</span>
            </LinkButton>
          )}
          <div className="flex-1" />
          {isLast ? (
            <Button size="lg" className="h-14 min-w-56 text-base" onClick={submit} loading={busy} icon={!busy ? <Send className="size-4" /> : undefined}>
              {phase === "creating"
                ? "Enregistrement…"
                : phase === "uploading"
                  ? `Envoi des photos ${progress.done}/${progress.total}…`
                  : phase === "notifying"
                    ? "Notification…"
                    : "Envoyer le ticket"}
            </Button>
          ) : (
            (step !== "type" && step !== "criticite") || (step === "type" ? draft.request_type_id : draft.criticality_id) ? (
              <Button size="lg" className="min-w-44" onClick={next} disabled={busy}>
                Suivant <ArrowRight className="size-4" />
              </Button>
            ) : (
              <p className="eyebrow pr-3">Choisissez une rubrique</p>
            )
          )}
        </div>
      </div>
      {busy && phase !== "creating" && (
        <p className="mt-3 flex items-center justify-center gap-2 text-sm text-subtle">
          <LoaderCircle className="size-4 animate-spin" /> Ne fermez pas la page pendant l&apos;envoi.
        </p>
      )}
    </div>
  );
}

function StepTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-fg sm:text-[28px]">{title}</h1>
      {subtitle && <p className="mt-1.5 text-[15px] text-muted">{subtitle}</p>}
    </div>
  );
}

function Recap({
  draft,
  type,
  criticality,
  fields,
  isSuggestion,
  lists,
  fileCount,
  onEdit,
  steps,
}: {
  draft: TicketDraft;
  type: WizardType | null;
  criticality: WizardCriticality | null;
  fields: FormField[];
  isSuggestion: boolean;
  lists: WizardLists;
  fileCount: number;
  onEdit: (s: WizardStep) => void;
  steps: WizardStep[];
}) {
  const name = (arr: { id: string; name: string }[], id: string | null) => arr.find((x) => x.id === id)?.name;
  const version = lists.versions.find((v) => v.id === draft.version_id)?.label;
  const location = [name(lists.workshops, draft.workshop_id), name(lists.workstations, draft.workstation_id), name(lists.machines, draft.machine_id), version ? `version ${version}` : null]
    .filter(Boolean)
    .join(" › ");

  function display(f: FormField): string | null {
    if (f.type === "photo") return null;
    if (isSystemField(f.key)) {
      switch (f.key) {
        case "workshop_id":
        case "workstation_id":
        case "machine_id":
        case "version_id":
          return null;
        case "requesting_service_id":
          return lists.services.find((x) => x.id === draft.requesting_service_id)?.label ?? null;
        case "started_at":
          return draft.started_at ? formatDateTime(draft.started_at) : null;
        case "frequency":
          return draft.frequency ? FREQUENCY_LABELS[draft.frequency as keyof typeof FREQUENCY_LABELS] : null;
        case "suggestion_gains":
          return draft.suggestion_gains.length ? draft.suggestion_gains.map((g) => GAIN_LABELS[g]).join(", ") : null;
        case "production_stopped":
          return draft.production_stopped == null ? null : draft.production_stopped ? "Oui" : "Non";
        case "downtime_minutes":
          return draft.downtime_minutes ? formatDuration(draft.downtime_minutes) : null;
        default: {
          const v = (draft as unknown as Record<string, unknown>)[f.key];
          return v == null || v === "" ? null : String(v);
        }
      }
    }
    const v = draft.custom_fields[f.key];
    if (v == null || v === "") return null;
    if (f.type === "boolean") return v ? "Oui" : "Non";
    if (f.type === "date") return formatDateTime(String(v));
    if (f.type === "list") return fieldOptions(f).find((o) => o.value === v)?.label ?? String(v);
    return String(v);
  }

  const sections: { step: WizardStep; rows: { label: string; value: string }[] }[] = (["localisation", "description", "impact"] as const)
    .filter((s) => steps.includes(s))
    .map((s) => ({
      step: s,
      rows: [
        ...(s === "localisation" && location ? [{ label: "Lieu", value: location }] : []),
        ...fields
          .filter((f) => f.step === s && isFieldApplicable(f, isSuggestion))
          .map((f) => ({ label: f.label, value: display(f) }))
          .filter((r): r is { label: string; value: string } => !!r.value),
      ],
    }));

  return (
    <div className="glass rounded-xl p-5 sm:p-7">
      <h2 className="eyebrow">Récapitulatif</h2>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {type && (
          <button
            type="button"
            onClick={() => onEdit("type")}
            className="inline-flex h-8 items-center gap-2 rounded-sm border border-line px-3 text-[13px] font-medium text-fg transition-colors hover:border-line-strong"
          >
            <DynamicIcon name={type.icon} className="size-4" style={{ color: type.color }} /> {type.label}
          </button>
        )}
        {criticality && (
          <button
            type="button"
            onClick={() => onEdit("criticite")}
            className="inline-flex h-8 items-center gap-2 rounded-sm border border-line px-3 text-[13px] font-medium text-fg transition-colors hover:border-line-strong"
          >
            <span className="inline-block size-[7px]" style={{ backgroundColor: criticality.color }} aria-hidden />
            {criticality.label} · <span className="font-mono text-[12px] text-muted">{formatDuration(criticality.target_minutes)}</span>
          </button>
        )}
      </div>
      <dl className="mt-5 space-y-5">
        {sections.map((sec) => (
          <div key={sec.step}>
            <div className="mb-2 flex items-center justify-between">
              <dt className="eyebrow">{STEP_LABELS[sec.step]}</dt>
              <button type="button" onClick={() => onEdit(sec.step)} className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
                <Pencil className="size-3.5" /> Modifier
              </button>
            </div>
            {sec.rows.length === 0 ? (
              <dd className="text-sm text-subtle">—</dd>
            ) : (
              sec.rows.map((r) => (
                <dd key={r.label} className="mb-1.5 text-sm">
                  <span className="text-subtle">{r.label} : </span>
                  <span className="whitespace-pre-line font-medium text-fg">{r.value.length > 220 ? r.value.slice(0, 220) + "…" : r.value}</span>
                </dd>
              ))
            )}
          </div>
        ))}
        <div>
          <dt className="eyebrow mb-1">Pièces jointes</dt>
          <dd className="text-sm font-medium text-fg">{fileCount ? `${fileCount} fichier(s)` : "Aucune"}</dd>
        </div>
      </dl>
    </div>
  );
}
