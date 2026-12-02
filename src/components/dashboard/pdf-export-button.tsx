"use client";

import { FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Export PDF du dashboard : capture des cartes et graphiques, mise en page A4 paysage. */
export function PdfExportButton({ title, subtitle, filename }: { title: string; subtitle: string; filename: string }) {
  const [busy, setBusy] = useState(false);

  async function exportPdf() {
    setBusy(true);
    try {
      const [{ jsPDF }, { toJpeg }] = await Promise.all([import("jspdf"), import("html-to-image")]);
      const root = document.getElementById("dashboard-content");
      if (!root) return;
      const blocks = Array.from(root.querySelectorAll<HTMLElement>("[data-pdf-block]"));
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const W = pdf.internal.pageSize.getWidth();
      const H = pdf.internal.pageSize.getHeight();
      const M = 10;
      const dark = document.documentElement.classList.contains("dark");

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      pdf.text(title, M, M + 6);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.setTextColor(100);
      pdf.text(subtitle, M, M + 12);
      pdf.setTextColor(0);

      let x = M;
      let y = M + 18;
      let rowH = 0;
      const kpiW = (W - 2 * M - 3 * 4) / 4;
      const chartW = (W - 2 * M - 6) / 2;
      for (const el of blocks) {
        const isKpi = el.closest("[data-kpi-grid]") != null;
        const img = await toJpeg(el, { quality: 0.88, pixelRatio: 1.6, backgroundColor: dark ? "#0b1220" : "#ffffff", style: { backdropFilter: "none", boxShadow: "none" }, cacheBust: true });
        const w = isKpi ? kpiW : el.offsetWidth > root.offsetWidth * 0.6 ? W - 2 * M : chartW;
        const h = (el.offsetHeight / el.offsetWidth) * w;
        if (x + w > W - M + 0.1) {
          x = M;
          y += rowH + 4;
          rowH = 0;
        }
        if (y + h > H - M) {
          pdf.addPage();
          x = M;
          y = M;
          rowH = 0;
        }
        pdf.addImage(img, "JPEG", x, y, w, h);
        x += w + 4;
        rowH = Math.max(rowH, h);
      }
      pdf.save(filename);
    } catch (e) {
      console.error(e);
      toast.error("L'export PDF a échoué. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="secondary" onClick={exportPdf} loading={busy} icon={<FileText className="size-4 text-rose-600" />}>
      PDF
    </Button>
  );
}
