"use client";

import { FileSpreadsheet, TriangleAlert, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { importWorkbook, previewWorkbook } from "@/app/(app)/methode/indicateurs/actions";
import { Button, buttonClasses } from "@/components/ui/button";

type Preview = { documents: number; controls: number; requests: number; ncs: number; machines: string[]; versions: string[]; hasSettings: boolean; year: number | null; warnings: string[] };

/** Import du classeur « Indicateurs Méthodes » (même format que le fichier Excel) et export. */
export function ImportPanel({ canSettings }: { canSettings: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mode, setMode] = useState<"remplacer" | "ajouter">("remplacer");
  const [withSettings, setWithSettings] = useState(true);
  const [pending, start] = useTransition();
  const router = useRouter();

  function choose(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setPreview(null);
    const fd = new FormData();
    fd.set("file", f);
    start(async () => {
      const r = await previewWorkbook(fd);
      if (!r.ok) return void toast.error(r.error);
      setPreview(r.data as Preview);
    });
  }

  function doImport() {
    if (!file) return;
    const fd = new FormData();
    fd.set("file", file);
    fd.set("mode", mode);
    fd.set("settings", withSettings ? "1" : "0");
    start(async () => {
      const r = await importWorkbook(fd);
      if (!r.ok) return void toast.error(r.error);
      const d = r.data!;
      toast.success(`Import terminé : ${d.documents} documents, ${d.controls} contrôles, ${d.requests} demandes, ${d.ncs} NC.`);
      setFile(null);
      setPreview(null);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <section className="glass rounded-3xl p-6">
        <h2 className="font-head text-2xl font-bold text-fg">Importer le classeur Excel</h2>
        <p className="mt-1 text-sm text-muted">
          Fichier « Indicateurs Méthodes » (.xlsx) : onglets <strong>Paramètres</strong>, <strong>Délai</strong>, <strong>Qualité</strong>, <strong>Réactivité</strong> et <strong>Non-conformités</strong>, données à partir de la
          ligne 6, comme dans le classeur d&apos;origine.
        </p>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="mt-5 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand/30 bg-brand/[0.03] px-4 py-10 text-center transition hover:border-brand/60 hover:bg-brand/[0.06]"
        >
          <FileSpreadsheet className="size-10 text-emerald-600" />
          <span className="font-semibold text-fg">{file ? file.name : "Choisir le fichier .xlsx"}</span>
          <span className="text-sm text-subtle">10 Mo maximum · rien n&apos;est importé avant votre confirmation</span>
        </button>
        <input ref={fileRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => (choose(e.target.files?.[0]), (e.target.value = ""))} />

        {preview && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Documents (délai)", preview.documents],
                ["Contrôles (qualité)", preview.controls],
                ["Demandes", preview.requests],
                ["Non-conformités", preview.ncs],
              ].map(([l, n]) => (
                <div key={String(l)} className="rounded-2xl bg-sunken p-3">
                  <p className="font-head text-2xl font-bold text-fg">{n}</p>
                  <p className="text-xs text-subtle">{l}</p>
                </div>
              ))}
            </div>
            {preview.machines.length > 0 && (
              <p className="text-sm text-muted">
                Machines : {preview.machines.join(", ")} · Versions : {preview.versions.join(", ") || "—"}
              </p>
            )}
            {preview.warnings.length > 0 && (
              <div className="rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
                <p className="mb-1 flex items-center gap-2 font-semibold">
                  <TriangleAlert className="size-4" /> Contrôle de saisie
                </p>
                <ul className="list-disc space-y-0.5 pl-5">
                  {preview.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold text-fg">Registres existants</legend>
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="radio" name="mode" checked={mode === "remplacer"} onChange={() => setMode("remplacer")} className="size-4 accent-[var(--brand)]" />
                Remplacer les documents, contrôles, demandes saisies et NC par ceux du fichier
              </label>
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="radio" name="mode" checked={mode === "ajouter"} onChange={() => setMode("ajouter")} className="size-4 accent-[var(--brand)]" />
                Ajouter les lignes du fichier aux registres existants
              </label>
            </fieldset>
            {canSettings && preview.hasSettings && (
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={withSettings} onChange={(e) => setWithSettings(e.target.checked)} className="size-4 accent-[var(--brand)]" />
                Reprendre aussi les objectifs, seuils, année ({preview.year ?? "—"}) et mode de calcul des délais
              </label>
            )}
            <Button size="lg" loading={pending} onClick={doImport} icon={<Upload className="size-5" />}>
              Importer
            </Button>
          </div>
        )}
        {pending && !preview && <p className="mt-4 text-sm text-subtle">Lecture du fichier…</p>}
      </section>

      <section className="glass rounded-3xl p-6">
        <h2 className="font-head text-2xl font-bold text-fg">Exporter</h2>
        <p className="mt-1 text-sm text-muted">Classeur au même format (réimportable) : paramètres, registres et tableau de bord du mois.</p>
        <a href="/api/export/indicateurs" className={buttonClasses("primary", "lg", "mt-5 w-full")}>
          <FileSpreadsheet className="size-5" /> Télécharger le classeur
        </a>
        <p className="mt-4 text-xs text-subtle">
          Les tickets du site comptent automatiquement comme demandes (Réactivité) : date de création → date de résolution. Ils figurent dans l&apos;onglet Réactivité de l&apos;export (source « Ticket »).
        </p>
      </section>
    </div>
  );
}
