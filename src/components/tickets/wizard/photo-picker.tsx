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
    "group flex min-h-24 flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-line-strong bg-surface px-3 py-4 text-[13px] font-medium text-fg transition-colors hover:border-solid hover:border-[var(--primary)] hover:bg-sunken";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <button type="button" className={btn} onClick={() => cameraRef.current?.click()}>
          <Camera className="size-6 text-brand" strokeWidth={1.5} />
          Prendre une photo
        </button>
        <button type="button" className={btn} onClick={() => videoRef.current?.click()}>
          <Video className="size-6 text-subtle group-hover:text-fg" strokeWidth={1.5} />
          Filmer
        </button>
        <button type="button" className={btn} onClick={() => filesRef.current?.click()}>
          <ImagePlus className="size-6 text-subtle group-hover:text-fg" strokeWidth={1.5} />
          Choisir des fichiers
        </button>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => (add(e.target.files), (e.target.value = ""))} />
      <input ref={videoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => (add(e.target.files), (e.target.value = ""))} />
      <input ref={filesRef} type="file" accept={ACCEPTED_FILES} multiple className="hidden" onChange={(e) => (add(e.target.files), (e.target.value = ""))} />

      {files.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {files.map((f) => (
            <li key={f.id} className="group relative aspect-square overflow-hidden rounded-md border border-line bg-sunken">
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
              <span className="absolute inset-x-0 bottom-0 bg-black/65 px-2 py-1 font-mono text-[10.5px] text-white">
                {formatBytes(f.file.size)}
              </span>
              <button
                type="button"
                onClick={() => remove(f.id)}
                className="absolute right-1 top-1 grid size-8 place-items-center rounded-sm bg-black/65 text-white transition-colors hover:bg-danger"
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
