"use client";

import { Forward, HelpCircle, Pencil, ShieldAlert, Trash2, UserCheck, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import {
  assignTicket,
  changeStatus,
  deleteTicket,
  forwardTicket,
  requestInfo,
  updateTicketContent,
} from "@/app/(app)/tickets/[numero]/actions";
import { ChipPicker, NumberStepper, YesNo } from "@/components/tickets/wizard/inputs";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { toDateTimeLocal } from "@/lib/format";
import { STATUS_ACTION_LABELS, STATUS_META, TRANSITIONS, type TicketStatus } from "@/lib/tickets/status";
import { cn } from "@/lib/utils";

type Result = { ok: true; message?: string } | { ok: false; error: string };

export type ActionTicket = {
  id: string;
  number: string;
  title: string;
  status: TicketStatus;
  assigned_to: string | null;
  request_type_id: string;
  criticality_id: string;
  workshop_id: string | null;
  workstation_id: string | null;
  machine_id: string | null;
  part_reference: string | null;
  description: string | null;
  production_stopped: boolean;
  downtime_minutes: number | null;
  parts_impacted: number | null;
  parts_scrapped: number | null;
  people_impacted: number | null;
};

export type Contact = { id: string; name: string; email: string; organization: string | null; category: string };

type Props = {
  ticket: ActionTicket;
  currentUserId: string;
  perms: { edit: boolean; assign: boolean; close: boolean; delete: boolean; indicators?: boolean };
  assignees: { id: string; name: string }[];
  causes: { id: string; label: string }[];
  contacts: Contact[];
  infoTemplate: string;
  lists: {
    types: { id: string; label: string; icon: string; color: string }[];
    criticalities: { id: string; label: string; emoji: string | null; color: string }[];
    workshops: { id: string; name: string }[];
    workstations: { id: string; name: string; workshop_id: string | null }[];
    machines: { id: string; name: string; workstation_id: string | null }[];
  };
};

function useAction() {
  const [pending, start] = useTransition();
  const router = useRouter();
  function run(fn: () => Promise<Result>, onSuccess?: () => void) {
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.message) toast.success(res.message);
      onSuccess?.();
      router.refresh();
    });
  }
  return { pending, run };
}

const STATUS_BUTTON_STYLE: Partial<Record<TicketStatus, "primary" | "secondary" | "success" | "danger">> = {
  pris_en_charge: "primary",
  en_cours: "secondary",
  en_attente_infos: "secondary",
  resolu: "success",
  cloture: "secondary",
  rejete: "danger",
};

/** Panneau d'actions du Bureau Méthode : statut, assignation, demander des infos, transférer… */
export function TicketActions(props: Props) {
  const { ticket, perms } = props;
  const { pending, run } = useAction();
  const [modal, setModal] = useState<null | "resolve" | "reject" | "info" | "forward" | "edit">(null);
  const close = () => setModal(null);

  const targets = TRANSITIONS[ticket.status].filter((t) => (t === "cloture" || t === "rejete" ? perms.close : perms.edit));

  function onStatus(to: TicketStatus) {
    if (to === "resolu") return setModal("resolve");
    if (to === "rejete") return setModal("reject");
    if (to === "en_attente_infos" && perms.edit) return setModal("info");
    run(() => changeStatus(ticket.id, to));
  }

  return (
    <div className="space-y-4">
      {targets.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-subtle">Changer le statut</p>
          <div className="flex flex-wrap gap-2">
            {targets.map((to) => (
              <Button
                key={to}
                variant={STATUS_BUTTON_STYLE[to] ?? "secondary"}
                size="md"
                disabled={pending}
                onClick={() => onStatus(to)}
                icon={<DynamicIcon name={STATUS_META[to].icon} className="size-4" />}
              >
                {ticket.status === "resolu" && to === "en_cours"
                  ? "Rouvrir"
                  : ["cloture", "rejete"].includes(ticket.status) && to === "en_cours"
                    ? "Rouvrir"
                    : (STATUS_ACTION_LABELS[to] ?? STATUS_META[to].label)}
              </Button>
            ))}
          </div>
        </div>
      )}

      {perms.assign && (
        <div>
          <label htmlFor="assignee" className="mb-2 block text-xs font-bold uppercase tracking-wider text-subtle">
            Personne en charge
          </label>
          <div className="flex gap-2">
            <Select
              id="assignee"
              value={ticket.assigned_to ?? ""}
              disabled={pending}
              onChange={(e) => run(() => assignTicket(ticket.id, e.target.value || null))}
              className="h-11 flex-1"
            >
              <option value="">— Personne —</option>
              {props.assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
            {ticket.assigned_to !== props.currentUserId && (
              <Button variant="secondary" disabled={pending} onClick={() => run(() => assignTicket(ticket.id, props.currentUserId))} icon={<UserCheck className="size-4" />}>
                Moi
              </Button>
            )}
          </div>
        </div>
      )}

      {perms.edit && (
        <div className="grid gap-2 [&>button]:justify-start">
          <Button variant="secondary" onClick={() => setModal("info")} icon={<HelpCircle className="size-4 text-amber-500" />}>
            Demander des infos
          </Button>
          <Button variant="secondary" onClick={() => setModal("forward")} icon={<Forward className="size-4 text-teal-600" />}>
            Transférer
          </Button>
          <Button variant="ghost" onClick={() => setModal("edit")} icon={<Pencil className="size-4" />}>
            Modifier
          </Button>
          {perms.indicators && (
            <a href={`/methode/indicateurs?onglet=nc&depuis=${ticket.id}`} className="inline-flex h-11 items-center justify-start gap-2 rounded-[14px] px-5 text-[15px] font-medium text-muted transition hover:bg-fg/5 hover:text-fg">
              <ShieldAlert className="size-4 text-pink-600" /> Créer une non-conformité
            </a>
          )}
          {perms.delete && (
            <ConfirmButton
              variant="ghost"
              size="md"
              icon={<Trash2 className="size-4" />}
              className="text-rose-600 hover:text-rose-700"
              title={`Supprimer définitivement ${ticket.number} ?`}
              description="Le ticket, son historique et ses pièces jointes seront supprimés. Préférez l'archivage pour garder une trace."
              confirmLabel="Supprimer définitivement"
              onConfirm={() => deleteTicket(ticket.id)}
            >
              Supprimer
            </ConfirmButton>
          )}
        </div>
      )}

      <ResolveModal open={modal === "resolve"} onClose={close} {...props} />
      <RejectModal open={modal === "reject"} onClose={close} ticketId={ticket.id} />
      <RecipientModal mode="info" open={modal === "info"} onClose={close} {...props} />
      <RecipientModal mode="forward" open={modal === "forward"} onClose={close} {...props} />
      {modal === "edit" && <EditModal open onClose={close} {...props} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
function ResolveModal({ open, onClose, ticket, causes }: Props & { open: boolean; onClose: () => void }) {
  const { pending, run } = useAction();
  const [cause, setCause] = useState<string | null>(null);
  const [action, setAction] = useState("");
  const [time, setTime] = useState<number | null>(30);
  const [date, setDate] = useState(() => toDateTimeLocal(new Date()));
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Marquer le ticket résolu"
      description="Ces informations alimentent le dashboard et sont envoyées au créateur du ticket."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant="success"
            loading={pending}
            onClick={() =>
              run(
                () =>
                  changeStatus(ticket.id, "resolu", {
                    cause_id: cause ?? "",
                    action,
                    time_spent_minutes: time ?? 0,
                    resolved_at: date ? new Date(date).toISOString() : undefined,
                  }),
                onClose,
              )
            }
          >
            Valider la résolution
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <Field label="Cause identifiée" required>
          <ChipPicker columns="grid-cols-2" options={causes.map((c) => ({ value: c.id, label: c.label }))} value={cause} onChange={(v) => setCause(v as string)} />
        </Field>
        <Field label="Action réalisée" htmlFor="res-action" required>
          <Textarea id="res-action" rows={3} value={action} onChange={(e) => setAction(e.target.value)} placeholder="Ex. : remplacement du capteur et réglage" />
        </Field>
        <Field label="Temps passé" required>
          <NumberStepper value={time} onChange={setTime} step={15} unit="min" quick={[15, 30, 60, 120, 240]} />
        </Field>
        <Field label="Date de résolution" htmlFor="res-date" required>
          <Input id="res-date" type="datetime-local" value={date} max={toDateTimeLocal(new Date())} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function RejectModal({ open, onClose, ticketId }: { open: boolean; onClose: () => void; ticketId: string }) {
  const { pending, run } = useAction();
  const [reason, setReason] = useState("");
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Rejeter le ticket"
      description="Le motif est communiqué au créateur du ticket."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="danger" loading={pending} onClick={() => run(() => changeStatus(ticketId, "rejete", { reason }), onClose)}>
            Rejeter
          </Button>
        </>
      }
    >
      <Field label="Motif du rejet" htmlFor="reject-reason" required>
        <Textarea id="reject-reason" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. : doublon du ticket TDM-2026-0012" />
      </Field>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
const CATEGORY_LABELS: Record<string, string> = { interne: "Interne", fournisseur: "Fournisseur", maintenance: "Maintenance", autre: "Autre" };

function RecipientModal({ mode, open, onClose, ticket, contacts, infoTemplate }: Props & { mode: "info" | "forward"; open: boolean; onClose: () => void }) {
  const { pending, run } = useAction();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState(mode === "info" ? infoTemplate : "");
  const [save, setSave] = useState(false);
  const [q, setQ] = useState("");
  const known = contacts.some((c) => c.email.toLowerCase() === email.trim().toLowerCase());
  const filtered = contacts.filter((c) => !q || `${c.name} ${c.email} ${c.organization ?? ""}`.toLowerCase().includes(q.toLowerCase()));

  function submit() {
    if (mode === "info") run(() => requestInfo(ticket.id, { email, name, message, saveContact: save && !known }), onClose);
    else run(() => forwardTicket(ticket.id, { email, message, name }), onClose);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={mode === "info" ? "Demander des informations" : "Transférer le ticket"}
      description={
        mode === "info"
          ? "La personne reçoit un e-mail avec un lien sécurisé pour répondre, sans compte. Sa réponse s'ajoute à l'historique."
          : "La personne reçoit le ticket complet (description, impact, photos) par e-mail."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button loading={pending} onClick={submit} disabled={!email.trim()} icon={mode === "info" ? <HelpCircle className="size-4" /> : <Forward className="size-4" />}>
            {mode === "info" ? "Envoyer la demande" : "Transférer"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {contacts.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-semibold text-fg">Carnet de contacts</p>
            {contacts.length > 6 && <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un contact…" className="mb-2 h-11" />}
            <div className="scroll-thin grid max-h-52 gap-2 overflow-y-auto sm:grid-cols-2">
              {filtered.map((c) => {
                const active = c.email.toLowerCase() === email.toLowerCase();
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setEmail(c.email);
                      setName(c.name);
                    }}
                    className={cn(
                      "rounded-2xl px-3 py-2.5 text-left ring-1 transition",
                      active ? "bg-brand text-white ring-brand" : "bg-surface-strong/70 ring-line hover:shadow-md",
                    )}
                  >
                    <span className="block truncate text-sm font-semibold">{c.name}</span>
                    <span className={cn("block truncate text-xs", active ? "text-white/80" : "text-subtle")}>
                      {c.email} · {CATEGORY_LABELS[c.category] ?? c.category}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Adresse e-mail" htmlFor={`${mode}-email`} required>
            <Input id={`${mode}-email`} type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@entreprise.fr" />
          </Field>
          <Field label="Nom" htmlFor={`${mode}-name`}>
            <Input id={`${mode}-name`} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
        </div>
        <Field label="Message" htmlFor={`${mode}-message`} required={mode === "info"}>
          <Textarea id={`${mode}-message`} rows={mode === "info" ? 9 : 4} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        {mode === "info" && email && !known && (
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="size-5 accent-[var(--brand)]" />
            <UserPlus className="size-4" /> Ajouter cette personne au carnet de contacts
          </label>
        )}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
function EditModal({ open, onClose, ticket, lists }: Props & { open: boolean; onClose: () => void }) {
  const { pending, run } = useAction();
  const [v, setV] = useState({
    title: ticket.title,
    request_type_id: ticket.request_type_id,
    criticality_id: ticket.criticality_id,
    workshop_id: ticket.workshop_id,
    workstation_id: ticket.workstation_id,
    machine_id: ticket.machine_id,
    part_reference: ticket.part_reference ?? "",
    description: ticket.description ?? "",
    production_stopped: ticket.production_stopped,
    downtime_minutes: ticket.downtime_minutes,
    parts_impacted: ticket.parts_impacted,
    parts_scrapped: ticket.parts_scrapped,
    people_impacted: ticket.people_impacted,
  });
  const set = (patch: Partial<typeof v>) => setV((x) => ({ ...x, ...patch }));
  const stations = lists.workstations.filter((s) => !v.workshop_id || !s.workshop_id || s.workshop_id === v.workshop_id);
  const machines = lists.machines.filter((m) => !m.workstation_id || !v.workstation_id || m.workstation_id === v.workstation_id);

  const row = (label: string, children: ReactNode, id?: string) => (
    <Field label={label} htmlFor={id} required>
      {children}
    </Field>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={`Modifier ${ticket.number}`}
      description="Chaque modification est enregistrée dans l'historique."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button
            loading={pending}
            onClick={() =>
              run(
                () =>
                  updateTicketContent(ticket.id, {
                    ...v,
                    part_reference: v.part_reference || null,
                    description: v.description || null,
                  }),
                onClose,
              )
            }
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-2">
        <div className="md:col-span-2">{row("Titre", <Input id="e-title" value={v.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} />, "e-title")}</div>
        {row(
          "Type de demande",
          <Select id="e-type" value={v.request_type_id} onChange={(e) => set({ request_type_id: e.target.value })}>
            {lists.types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>,
          "e-type",
        )}
        {row(
          "Criticité",
          <Select id="e-crit" value={v.criticality_id} onChange={(e) => set({ criticality_id: e.target.value })}>
            {lists.criticalities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.label}
              </option>
            ))}
          </Select>,
          "e-crit",
        )}
        <Field label="Atelier / ligne" htmlFor="e-ws">
          <Select id="e-ws" value={v.workshop_id ?? ""} onChange={(e) => set({ workshop_id: e.target.value || null, workstation_id: null, machine_id: null })}>
            <option value="">—</option>
            {lists.workshops.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Poste" htmlFor="e-st">
          <Select id="e-st" value={v.workstation_id ?? ""} onChange={(e) => set({ workstation_id: e.target.value || null, machine_id: null })}>
            <option value="">—</option>
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Machine" htmlFor="e-m">
          <Select id="e-m" value={v.machine_id ?? ""} onChange={(e) => set({ machine_id: e.target.value || null })}>
            <option value="">—</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Référence pièce / OF" htmlFor="e-ref">
          <Input id="e-ref" value={v.part_reference} onChange={(e) => set({ part_reference: e.target.value })} />
        </Field>
        <div className="md:col-span-2">
          <Field label="Constat / description" htmlFor="e-desc">
            <Textarea id="e-desc" rows={4} value={v.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>
        </div>
        <Field label="Production arrêtée ?">
          <YesNo value={v.production_stopped} onChange={(b) => set({ production_stopped: b })} />
        </Field>
        <Field label="Temps d'arrêt (minutes)">
          <NumberStepper value={v.downtime_minutes} step={5} unit="min" onChange={(n) => set({ downtime_minutes: n })} />
        </Field>
        <Field label="Pièces impactées">
          <NumberStepper value={v.parts_impacted} onChange={(n) => set({ parts_impacted: n })} />
        </Field>
        <Field label="Pièces rebutées">
          <NumberStepper value={v.parts_scrapped} onChange={(n) => set({ parts_scrapped: n })} />
        </Field>
        <Field label="Personnes impactées">
          <NumberStepper value={v.people_impacted} onChange={(n) => set({ people_impacted: n })} />
        </Field>
      </div>
    </Modal>
  );
}
