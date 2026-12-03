"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label = "Imprimer / PDF" }: { label?: string }) {
  return (
    <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
      {label}
    </Button>
  );
}
