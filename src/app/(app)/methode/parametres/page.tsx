import { redirect } from "next/navigation";
import { can, requireMethode } from "@/lib/auth";

/** Première rubrique accessible : utilisateurs (droit « Paramètres »), sinon réglages de la découpe. */
export default async function SettingsIndex() {
  const user = await requireMethode();
  redirect(can(user, "access_settings") ? "/methode/parametres/utilisateurs" : "/methode/parametres/decoupe-sections");
}
