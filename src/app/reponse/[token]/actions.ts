"use server";

import { createHash } from "node:crypto";
import { notifyInfoReceived } from "@/lib/email/notify";
import { createAdminClient } from "@/lib/supabase/admin";

export type ResponseState = { error?: string; done?: boolean } | null;

/** Réponse d'une personne extérieure : enregistrée dans l'historique, le ticket repasse « En cours ». */
export async function submitResponse(_prev: ResponseState, formData: FormData): Promise<ResponseState> {
  const token = String(formData.get("token") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!/^[A-Za-z0-9_-]{30,}$/.test(token)) return { error: "Lien invalide." };
  if (body.length < 2) return { error: "Écrivez votre réponse avant d'envoyer." };
  if (body.length > 5000) return { error: "Réponse trop longue (5 000 caractères maximum)." };

  const admin = createAdminClient();
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { data, error } = await admin.rpc("submit_info_response", { p_token_hash: tokenHash, p_body: body });
  if (error || !data?.[0]) {
    return { error: error?.message?.includes("plus valide") ? error.message : "Ce lien n'est plus valide (expiré ou déjà utilisé)." };
  }
  const r = data[0];
  await notifyInfoReceived(r.ticket_id, r.requested_by, r.recipient_name || r.recipient_email, body);
  return { done: true };
}
