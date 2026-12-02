"use client";

import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { addComment } from "@/app/(app)/tickets/[numero]/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";

export function CommentForm({ ticketId }: { ticketId: string }) {
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  function submit() {
    if (!body.trim()) return;
    start(async () => {
      const res = await addComment(ticketId, body);
      if (!res.ok) return void toast.error(res.error);
      setBody("");
      toast.success(res.message);
      router.refresh();
    });
  }
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label htmlFor="comment" className="sr-only">
        Ajouter un commentaire
      </label>
      <Textarea
        id="comment"
        rows={2}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
        }}
        placeholder="Écrire un commentaire…"
        className="flex-1"
        maxLength={5000}
      />
      <Button size="lg" onClick={submit} loading={pending} disabled={!body.trim()} icon={<Send className="size-5" />}>
        Envoyer
      </Button>
    </div>
  );
}
