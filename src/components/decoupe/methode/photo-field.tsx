"use client";

import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ImageUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/form";
import { createClient } from "@/lib/supabase/client";

const TYPES = ["image/png", "image/jpeg", "image/webp"];

/**
 * Photo importée dans le stockage « decoupe » (section ou machine).
 * `preview` : visuel affiché quand aucune photo n'est importée.
 */
export function PhotoField({
  value,
  onChange,
  folder,
  label = "Photo",
  hint,
  preview,
}: {
  value: string;
  onChange: (url: string) => void;
  folder: "sections" | "machines";
  label?: string;
  hint?: ReactNode;
  preview: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!TYPES.includes(file.type)) return void toast.error("Format accepté : PNG, JPEG ou WebP.");
    if (file.size > 5 * 1024 * 1024) return void toast.error("Photo trop lourde (5 Mo maximum).");
    setBusy(true);
    const supabase = createClient();
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${folder}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("decoupe").upload(path, file, { contentType: file.type });
    setBusy(false);
    if (ref.current) ref.current.value = "";
    if (error) return void toast.error(`Envoi impossible : ${error.message}`);
    onChange(supabase.storage.from("decoupe").getPublicUrl(path).data.publicUrl);
    toast.success("Photo chargée : pensez à enregistrer.");
  }

  return (
    <div>
      <Label>{label}</Label>
      <div className="flex items-center gap-4">
        <span className="grid h-20 w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-sunken ring-1 ring-line">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="h-full w-full object-contain" />
          ) : (
            preview
          )}
        </span>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" loading={busy} icon={<ImageUp className="size-4" />} onClick={() => ref.current?.click()}>
            {value ? "Changer" : "Importer une photo"}
          </Button>
          {value && (
            <Button type="button" variant="ghost" size="sm" icon={<X className="size-4" />} onClick={() => onChange("")}>
              Retirer
            </Button>
          )}
          <input ref={ref} type="file" accept={TYPES.join(",")} hidden onChange={(e) => upload(e.target.files?.[0])} />
        </div>
      </div>
      {hint && <p className="mt-1.5 text-[13px] text-subtle">{hint}</p>}
    </div>
  );
}
