"use client";

import { ImageUp, RotateCcw } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { saveAppSettings } from "@/app/(app)/methode/parametres/actions";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import type { Appearance } from "@/lib/settings";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Section } from "./section";
import { useRun } from "./use-run";

const PRESETS = ["#2563eb", "#1d4ed8", "#0891b2", "#0d9488", "#16a34a", "#7c3aed", "#c026d3", "#e11d48", "#ea580c", "#334155"];

export function AppearanceForm({ appearance }: { appearance: Appearance }) {
  const { pending, run } = useRun();
  const [v, setV] = useState(appearance);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/svg+xml", "image/webp"].includes(file.type)) return void toast.error("Format accepté : PNG, JPEG, SVG ou WebP.");
    if (file.size > 5 * 1024 * 1024) return void toast.error("Logo trop lourd (5 Mo maximum).");
    setUploading(true);
    const supabase = createClient();
    const path = `logo-${Date.now()}.${file.name.split(".").pop()?.toLowerCase() || "png"}`;
    const { error } = await supabase.storage.from("branding").upload(path, file, { contentType: file.type });
    setUploading(false);
    if (error) return void toast.error(`Envoi impossible : ${error.message}`);
    const { data } = supabase.storage.from("branding").getPublicUrl(path);
    setV((x) => ({ ...x, logo_url: data.publicUrl }));
    toast.success("Logo chargé : pensez à enregistrer.");
  }

  return (
    <Section title="Apparence" description="Logo, nom du site, message d'accueil et couleur principale. Les changements s'appliquent à tout le site dès l'enregistrement.">
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Field label="Logo" hint="PNG transparent conseillé, carré, 512 × 512 px. Sans logo personnalisé, /logo-tdm.png est utilisé.">
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-20 place-items-center rounded-md border border-line bg-sunken">
                <BrandLogo logoUrl={v.logo_url} showName={false} size={60} />
              </span>
              <Button variant="secondary" loading={uploading} icon={<ImageUp className="size-4" />} onClick={() => fileRef.current?.click()}>
                Changer le logo
              </Button>
              {v.logo_url && (
                <Button variant="ghost" icon={<RotateCcw className="size-4" />} onClick={() => setV({ ...v, logo_url: null })}>
                  Logo par défaut
                </Button>
              )}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden onChange={(e) => upload(e.target.files?.[0])} />
            </div>
          </Field>
          <Field label="Nom du site" htmlFor="a-name" required>
            <Input id="a-name" value={v.site_name} maxLength={60} onChange={(e) => setV({ ...v, site_name: e.target.value })} />
          </Field>
          <Field label="Message d'accueil (page de connexion)" htmlFor="a-welcome">
            <Textarea id="a-welcome" rows={3} maxLength={400} value={v.welcome_message} onChange={(e) => setV({ ...v, welcome_message: e.target.value })} />
          </Field>
          <Field label="Couleur principale" required>
            <div className="flex flex-wrap items-center gap-2">
              {PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setV({ ...v, primary_color: c })}
                  className={cn("size-10 rounded-xl ring-offset-2 ring-offset-bg transition", v.primary_color === c && "ring-2 ring-fg")}
                  style={{ backgroundColor: c }}
                  aria-label={`Couleur ${c}`}
                />
              ))}
              <input type="color" value={v.primary_color} onChange={(e) => setV({ ...v, primary_color: e.target.value })} className="size-10 cursor-pointer rounded-xl border border-line bg-transparent" aria-label="Couleur personnalisée" />
              <span className="font-mono text-sm text-subtle">{v.primary_color}</span>
            </div>
          </Field>
          <Button size="lg" loading={pending} onClick={() => run(() => saveAppSettings("appearance", v))}>
            Enregistrer l&apos;apparence
          </Button>
        </div>

        <div>
          <p className="eyebrow mb-2">Aperçu</p>
          <div className="glass space-y-4 rounded-xl p-5" style={{ "--brand": v.primary_color } as CSSProperties}>
            <BrandLogo logoUrl={v.logo_url} siteName={v.site_name} size={40} />
            <p className="text-sm text-muted">{v.welcome_message}</p>
            <div className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-white">Nouveau ticket</div>
            <div className="flex gap-2">
              <span className="inline-flex h-6 items-center rounded-sm border border-[var(--primary)]/45 px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-brand">Badge</span>
              <span className="text-sm font-medium text-brand">Texte accentué</span>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
