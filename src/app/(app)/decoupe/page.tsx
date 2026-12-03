import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FAMILY_COOKIE, familyPath } from "@/lib/decoupe/labels";

/** Entrée de la rubrique Découpe : le dernier atelier utilisé (goulottes par défaut). */
export default async function DecoupePage() {
  const last = (await cookies()).get(FAMILY_COOKIE)?.value;
  redirect(familyPath(last === "profile" ? "profile" : "goulotte"));
}
