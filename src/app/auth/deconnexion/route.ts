import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Déconnexion (aussi utilisée quand un compte a été désactivé). */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const reason = request.nextUrl.searchParams.get("raison");
  const url = new URL("/connexion", request.url);
  if (reason === "desactive") url.searchParams.set("raison", "desactive");
  return NextResponse.redirect(url);
}
