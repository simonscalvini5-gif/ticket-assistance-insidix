"use client";

import { Camera, FileText, ImagePlus, Video, X } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { formatBytes } from "@/lib/format";
import { ACCEPTED_FILES, MAX_FILE_BYTES, toLocalFile, type LocalFile } from "@/lib/tickets/upload";

/** Prise de photo directe (tablette / téléphone) ou choix de fichiers, avec aperçus. */
export function PhotoPicker({ files, onChange, max = 10 }: { files: LocalFile[]; onChange: (files: LocalFile[]) => void; max?: number }) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);

  function add(list: FileList | null) {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      if (next.length >= max) {
        toast.warning(`${max} fichiers maximum.`);
        break;
      }
      if (f.size > MAX_FILE_BYTES && !f.type.startsWith("image/")) {
        toast.error(`« ${f.name} » dépasse 50 Mo.`);
        continue;
      }
      next.push(toLocalFile(f));
    }
    onChange(next);
  }

  function remove(id: string) {
    const f = files.find((x) => x.id === id);
    if (f?.previewUrl) URL.revokeObjectURL(f.previewUrl);
    onChange(files.filter((x) => x.id !== id));
  }

  const btn =
    "flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl bg-surface-strong/80 px-3 py-4 text-sm font-semibold text-fg ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97]";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <button type="button" className={btn} onClick={() => cameraRef.current?.click()}>
          <span className="bg-brand-gradient grid size-12 place-items-center rounded-2xl text-white shadow-lg">
            <Camera className="size-6" />
          </span>
          Prendre une photo
        </button>
        <button type="button" className={btn} onClick={() => videoRef.current?.click()}>
          <span className="grid size-12 place-items-center rounded-2xl bg-violet-600 text-white shadow-lg">
            <Video className="size-6" />
          </span>
          Filmer
        </button>
        <button type="button" className={btn} onClick={() => filesRef.current?.click()}>
          <span className="grid size-12 place-items-center rounded-2xl bg-slate-600 text-white shadow-lg">
            <ImagePlus className="size-6" />
          </span>
          Choisir des fichiers
        </button>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => (add(e.target.files), (e.target.value = ""))} />
      <input ref={videoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => (add(e.target.files), (e.target.value = ""))} />
      <input ref={filesRef} type="file" accept={ACCEPTED_FILES} multiple className="hidden" onChange={(e) => (add(e.target.files), (e.target.value = ""))} />

      {files.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {files.map((f) => (
            <li key={f.id} className="group relative aspect-square overflow-hidden rounded-2xl bg-sunken ring-1 ring-line">
              {f.kind === "image" && f.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.previewUrl} alt={f.file.name} className="size-full object-cover" />
              ) : f.kind === "video" && f.previewUrl ? (
                <video src={f.previewUrl} className="size-full object-cover" muted playsInline />
              ) : (
                <div className="grid size-full place-items-center p-2 text-center text-xs text-subtle">
                  <FileText className="mb-1 size-8" />
                  {f.file.name}
                </div>
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-5 text-[11px] font-medium text-white">
                {formatBytes(f.file.size)}
              </span>
              <button
                type="button"
                onClick={() => remove(f.id)}
                className="absolute right-1.5 top-1.5 grid size-9 place-items-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-rose-600"
                aria-label={`Retirer ${f.file.name}`}
              >
                <X className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
