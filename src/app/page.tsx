import { redirect } from "next/navigation";
import { requireUser, ticketsHome } from "@/lib/auth";

/** Point d'entrée : chaque rôle arrive sur son espace. */
export default async function Home() {
  const user = await requireUser();
  redirect(ticketsHome(user));
}
