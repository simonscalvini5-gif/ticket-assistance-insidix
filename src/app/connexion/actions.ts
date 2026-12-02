"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendAccountEmail } from "@/lib/email/notify";

export type FormState = { error?: string; success?: string; fields?: Record<string, string> } | null;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(1, "Saisissez votre mot de passe."),
  suivant: z.string().optional(),
});

function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/connexion") ? next : "/";
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: { email } };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error || !data.user) {
    if (error?.code === "user_banned") return { error: "Ce compte est désactivé. Contactez un administrateur.", fields: { email } };
    return { error: "E-mail ou mot de passe incorrect.", fields: { email } };
  }

  const { data: profile } = await supabase.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
  if (!profile?.active) {
    await supabase.auth.signOut();
    return { error: "Ce compte est désactivé. Contactez un administrateur.", fields: { email } };
  }

  redirect(safeNext(parsed.data.suivant));
}

// Limitation simple des demandes répétées (par adresse, en mémoire du serveur)
const lastRequests = new Map<string, number>();

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Adresse e-mail invalide." };
  const email = parsed.data;
  const generic = {
    success: "Si un compte existe pour cette adresse, un e-mail vient d'être envoyé avec un lien pour choisir un nouveau mot de passe.",
  };

  const now = Date.now();
  if ((lastRequests.get(email) ?? 0) > now - 60_000) return generic;
  lastRequests.set(email, now);

  try {
    const admin = createAdminClient();
    const { data: profile } = await admin.from("profiles").select("first_name, last_name, active").eq("email", email).maybeSingle();
    if (profile?.active) {
      const { data } = await admin.auth.admin.generateLink({ type: "recovery", email });
      if (data?.properties?.hashed_token) {
        await sendAccountEmail("password_reset", {
          email,
          firstName: profile.first_name,
          lastName: profile.last_name,
          hashedToken: data.properties.hashed_token,
        });
      }
    }
  } catch (e) {
    console.error("[mot de passe oublié]", e);
  }
  return generic;
}

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
      .regex(/[A-Za-z]/, "Le mot de passe doit contenir au moins une lettre.")
      .regex(/[0-9]/, "Le mot de passe doit contenir au moins un chiffre."),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Les deux mots de passe ne sont pas identiques.", path: ["confirm"] });

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Le lien a expiré. Demandez un nouveau lien depuis « Mot de passe oublié »." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { error: "Choisissez un mot de passe différent de l'ancien." };
    if (error.code === "weak_password") return { error: "Mot de passe trop faible : ajoutez des lettres, chiffres et symboles." };
    return { error: "Impossible d'enregistrer le mot de passe. Réessayez." };
  }
  redirect("/?bienvenue=1");
}
