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
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {images.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => setOpen(a)}
                className="group relative block aspect-square w-full overflow-hidden rounded-2xl bg-sunken ring-1 ring-line"
                aria-label={`Agrandir ${a.file_name}`}
              >
                {a.url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.url} alt={a.file_name} loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-105" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <ul className="mt-3 space-y-2">
          {others.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-2xl bg-surface-strong/70 px-3 py-2.5 ring-1 ring-line">
              <span className="grid size-10 place-items-center rounded-xl bg-brand/10 text-brand">
                {a.mime_type?.startsWith("video/") ? <Play className="size-5" /> : <FileText className="size-5" />}
              </span>
              <button type="button" onClick={() => setOpen(a)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold text-fg">{a.file_name}</span>
                <span className="text-xs text-subtle">{formatBytes(a.size_bytes)}</span>
              </button>
              {a.url && (
                <a href={a.url} download={a.file_name} className="rounded-xl p-2 text-subtle hover:bg-fg/5 hover:text-fg" aria-label="Télécharger">
                  <Download className="size-5" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}

      {canAdd && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="inline-flex h-12 items-center gap-2 rounded-2xl bg-surface-strong px-4 text-sm font-semibold text-fg ring-1 ring-line transition hover:shadow-md"
          >
            <Camera className="size-5 text-brand" /> Prendre une photo
          </button>
          <button
            type="button"
            onClick={() => filesRef.current?.click()}
            className="inline-flex h-12 items-center gap-2 rounded-2xl bg-surface-strong px-4 text-sm font-semibold text-fg ring-1 ring-line transition hover:shadow-md"
          >
            <ImagePlus className="size-5 text-brand" /> Ajouter des fichiers
          </button>
          {uploading > 0 && (
            <span className="inline-flex items-center gap-2 text-sm text-subtle">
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
                <a href={open.url} download={open.file_name} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-brand px-4 text-sm font-semibold text-white">
                  <Download className="size-4" /> Télécharger
                </a>
              )}
            </>
          )
        }
      >
        {open?.url && open.mime_type?.startsWith("image/") && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={open.url} alt={open.file_name} className="mx-auto max-h-[70dvh] rounded-2xl object-contain" />
        )}
        {open?.url && open.mime_type?.startsWith("video/") && <video src={open.url} controls playsInline className="mx-auto max-h-[70dvh] w-full rounded-2xl" />}
        {open?.url && !open.mime_type?.startsWith("image/") && !open.mime_type?.startsWith("video/") && (
          <p className="text-muted">Aperçu indisponible : téléchargez le fichier pour l&apos;ouvrir.</p>
        )}
      </Modal>
    </div>
  );
}
