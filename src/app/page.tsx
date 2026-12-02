import { redirect } from "next/navigation";
import { can, requireUser } from "@/lib/auth";

/** Point d'entrée : chaque rôle arrive sur son espace. */
export default async function Home() {
  const user = await requireUser();
  redirect(can(user, "view_all_tickets") ? "/methode" : "/accueil");
}
