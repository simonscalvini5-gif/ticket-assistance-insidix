import "server-only";
import { createClient } from "@supabase/supabase-js";
import { assertPublicEnv, publicEnv, serverEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Client « service_role » : contourne la RLS.
 * À n'utiliser que pour : gestion des comptes (API d'administration), réponses externes par jeton,
 * lecture des destinataires/modèles d'e-mails lors de l'envoi.
 * Toujours vérifier les droits de l'appelant AVANT de l'utiliser.
 */
export function createAdminClient() {
  assertPublicEnv();
  const key = serverEnv().serviceRoleKey;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY manquant (voir .env.example).");
  return createClient<Database>(publicEnv.supabaseUrl, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
