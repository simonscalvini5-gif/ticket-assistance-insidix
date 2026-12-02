/**
 * Import du classeur « Indicateurs_Methodes » dans la base (onglets Paramètres, Délai,
 * Qualité, Réactivité, Non-conformités).
 *
 *   npm run import:excel -- <fichier.xlsx>                remplace les registres
 *   npm run import:excel -- <fichier.xlsx> --ajouter      ajoute aux registres existants
 *   npm run import:excel -- <fichier.xlsx> --sans-reglages ne modifie pas objectifs / année
 *
 * Le même import est disponible sur le site : Bureau Méthode › Indicateurs › Données › Importer.
 */
import { readFile } from "node:fs/promises";
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { applyIndicatorsImport, parseIndicatorsWorkbook, type ImportOptions } from "../src/lib/indicators/excel";

export async function importExcelFile(db: SupabaseClient<Database>, path: string, options: ImportOptions) {
  const buffer = await readFile(path);
  const parsed = await parseIndicatorsWorkbook(buffer);
  const report = await applyIndicatorsImport(db, parsed, options);
  console.log(
    `✔ Classeur importé : ${report.documents} documents (délai), ${report.controls} contrôles (qualité), ${report.requests} demandes, ${report.ncs} non-conformités, ${report.listsAdded} élément(s) de liste ajouté(s)`,
  );
  report.warnings.forEach((w) => console.log(`  ⚠ ${w}`));
  return report;
}

async function main() {
  config({ path: ".env.local" });
  config();
  const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (!file) {
    console.error("Usage : npm run import:excel -- <fichier.xlsx> [--ajouter] [--sans-reglages]");
    process.exit(1);
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("✖ NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis dans .env.local");
    process.exit(1);
  }
  const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  await importExcelFile(db, file, { replace: !process.argv.includes("--ajouter"), importSettings: !process.argv.includes("--sans-reglages") });
}

if (process.argv[1]?.includes("import-excel")) {
  main().catch((e) => {
    console.error("✖", e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
