"use client";

import { Camera, Download, FileText, ImagePlus, LoaderCircle, Play, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { attachmentsAdded, deleteAttachment } from "@/app/(app)/tickets/[numero]/actions";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Modal } from "@/components/ui/modal";
import { formatBytes, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { ACCEPTED_FILES, toLocalFile, uploadAttachment } from "@/lib/tickets/upload";

export type AttachmentView = {
  id: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  url: string | null;
  uploaded_by_name: string | null;
  created_at: string;
  canDelete: boolean;
};

/** Galerie des photos / vidéos, avec agrandissement et ajout depuis la tablette. */
export function Attachments({ ticketId, items, canAdd }: { ticketId: string; items: AttachmentView[]; canAdd: boolean }) {
  const [open, setOpen] = useState<AttachmentView | null>(null);
  const [uploading, setUploading] = useState(0);
  const [, start] = useTransition();
  const cameraRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function add(list: FileList | null) {
    if (!list?.length) return;
    const supabase = createClient();
    setUploading(list.length);
    let failed = 0;
    for (const f of Array.from(list)) {
      const r = await uploadAttachment(supabase, ticketId, toLocalFile(f), null);
      if (!r.ok) {
        failed++;
        toast.error(r.error);
      }
      setUploading((n) => n - 1);
    }
    if (failed < list.length) toast.success("Fichier(s) ajouté(s)");
    await attachmentsAdded(ticketId);
    start(() => router.refresh());
  }

  const images = items.filter((i) => i.mime_type?.startsWith("image/"));
  const others = items.filter((i) => !i.mime_type?.startsWith("image/"));

  return (
    <div>
      {items.length === 0 && !canAdd && <p className="text-sm text-subtle">Aucune pièce jointe.</p>}
      {images.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => setOpen(a)}
                className="group relative block aspect-square w-full overflow-hidden rounded-md border border-line bg-sunken transition-colors hover:border-[var(--primary)]"
                aria-label={`Agrandir ${a.file_name}`}
              >
                {a.url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.url} alt={a.file_name} loading="lazy" className="size-full object-cover" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <ul className="mt-3 divide-y divide-line border border-line">
          {others.map((a) => (
            <li key={a.id} className="flex items-center gap-3 bg-surface px-3 py-2.5">
              <span className="grid size-9 place-items-center border border-line bg-sunken text-muted">
                {a.mime_type?.startsWith("video/") ? <Play className="size-4" strokeWidth={1.75} /> : <FileText className="size-4" strokeWidth={1.75} />}
              </span>
              <button type="button" onClick={() => setOpen(a)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[13.5px] font-medium text-fg">{a.file_name}</span>
                <span className="tabular font-mono text-[11px] text-subtle">{formatBytes(a.size_bytes)}</span>
              </button>
              {a.url && (
                <a href={a.url} download={a.file_name} className="grid size-9 place-items-center rounded-sm text-subtle hover:bg-sunken hover:text-fg" aria-label="Télécharger">
                  <Download className="size-4" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}

      {canAdd && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-dashed border-line-strong bg-surface px-3.5 text-[13px] font-medium text-fg transition-colors hover:border-solid hover:border-[var(--primary)]"
          >
            <Camera className="size-4 text-brand" strokeWidth={1.75} /> Prendre une photo
          </button>
          <button
            type="button"
            onClick={() => filesRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-dashed border-line-strong bg-surface px-3.5 text-[13px] font-medium text-fg transition-colors hover:border-solid hover:border-[var(--primary)]"
          >
            <ImagePlus className="size-4 text-muted" strokeWidth={1.75} /> Ajouter des fichiers
          </button>
          {uploading > 0 && (
            <span className="eyebrow inline-flex items-center gap-2">
              <LoaderCircle className="size-4 animate-spin" /> Envoi en cours ({uploading})…
            </span>
          )}
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (add(e.target.files), (e.target.value = ""))} />
          <input ref={filesRef} type="file" accept={ACCEPTED_FILES} multiple hidden onChange={(e) => (add(e.target.files), (e.target.value = ""))} />
        </div>
      )}

      <Modal
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.file_name ?? ""}
        description={open ? `Ajouté par ${open.uploaded_by_name ?? "—"} le ${formatDateTime(open.created_at)} · ${formatBytes(open.size_bytes)}` : undefined}
        size="xl"
        footer={
          open && (
            <>
              {open.canDelete && (
                <ConfirmButton
                  variant="ghost"
                  size="md"
                  icon={<Trash2 className="size-4" />}
                  title="Supprimer ce fichier ?"
                  description="Le fichier sera définitivement supprimé du ticket."
                  confirmLabel="Supprimer"
                  onConfirm={async () => {
                    const res = await deleteAttachment(open.id);
                    if (res.ok) {
                      setOpen(null);
                      router.refresh();
                    }
                    return res;
                  }}
                >
                  Supprimer
                </ConfirmButton>
              )}
              {open.url && (
                <a href={open.url} download={open.file_name} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-[var(--primary-hover)]">
                  <Download className="size-4" /> Télécharger
                </a>
              )}
            </>
          )
        }
      >
        {open?.url && open.mime_type?.startsWith("image/") && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={open.url} alt={open.file_name} className="mx-auto max-h-[70dvh] object-contain" />
        )}
        {open?.url && open.mime_type?.startsWith("video/") && <video src={open.url} controls playsInline className="mx-auto max-h-[70dvh] w-full" />}
        {open?.url && !open.mime_type?.startsWith("image/") && !open.mime_type?.startsWith("video/") && (
          <p className="text-muted">Aperçu indisponible : téléchargez le fichier pour l&apos;ouvrir.</p>
        )}
      </Modal>
    </div>
  );
}
