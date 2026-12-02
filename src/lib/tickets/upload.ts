"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export const MAX_FILE_BYTES = 50 * 1024 * 1024; // limite du bucket
export const ACCEPTED_FILES = "image/*,video/*,application/pdf";

export type LocalFile = { id: string; file: File; previewUrl: string | null; kind: "image" | "video" | "other" };

export function toLocalFile(file: File): LocalFile {
  const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "other";
  return {
    id: crypto.randomUUID(),
    file,
    previewUrl: kind === "image" || kind === "video" ? URL.createObjectURL(file) : null,
    kind,
  };
}

function safeFileName(name: string) {
  const base = name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-");
  return base.slice(-80) || "fichier";
}

/** Réduit les photos lourdes (max 1920 px, JPEG 85 %) pour accélérer l'envoi depuis l'atelier. */
export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  if (file.size < 600 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const max = 1920;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file; // format non décodable (ex. HEIC hors Safari) : envoi tel quel
  }
}

/** Envoie un fichier dans le stockage puis enregistre la pièce jointe (contrôlé par la RLS). */
export async function uploadAttachment(
  supabase: SupabaseClient<Database>,
  ticketId: string,
  local: LocalFile,
  fieldKey: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const file = await compressImage(local.file);
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: `${file.name} dépasse 50 Mo` };
  const path = `${ticketId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
  const { error: upErr } = await supabase.storage.from("ticket-attachments").upload(path, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });
  if (upErr) return { ok: false, error: `${file.name} : ${upErr.message}` };
  const { error: dbErr } = await supabase.from("ticket_attachments").insert({
    ticket_id: ticketId,
    storage_path: path,
    file_name: file.name,
    mime_type: file.type || null,
    size_bytes: file.size,
    field_key: fieldKey,
  });
  if (dbErr) {
    await supabase.storage.from("ticket-attachments").remove([path]);
    return { ok: false, error: `${file.name} : ${dbErr.message}` };
  }
  return { ok: true };
}
