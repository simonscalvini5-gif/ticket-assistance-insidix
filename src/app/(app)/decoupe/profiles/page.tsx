import type { Metadata } from "next";
import { DecoupeAtelier } from "@/components/decoupe/atelier";
import { loadCutData } from "@/lib/decoupe/load";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe profilés" };

/** Atelier profilés Elcom : trouver une chute, découpe par machine, sur mesure, erreur de coupe. */
export default async function Page() {
  const data = await loadCutData(await createClient());
  return <DecoupeAtelier data={data} family="profile" />;
}
