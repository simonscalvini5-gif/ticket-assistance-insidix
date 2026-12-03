"use client";

import { useEffect, useRef } from "react";

/**
 * Fond « réseau » animé du bandeau (charte TDM by Insidix, comme l'outil Goulottes) :
 * points lumineux reliés par des filets fins, plus denses vers le bas, qui dérivent lentement.
 * L'animation s'arrête quand le bandeau sort de l'écran ou si l'utilisateur limite les animations.
 */
export function NetworkCanvas({ className, density = 11 }: { className?: string; density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    let pts: { x: number; y: number; r: number; vx: number; vy: number }[] = [];

    function setup() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c!.clientWidth;
      h = c!.clientHeight;
      c!.width = w * dpr;
      c!.height = h * dpr;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      let s = 11;
      const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      // Nuage plus dense vers le bas et à droite, comme une vague de données
      pts = Array.from({ length: Math.min(130, Math.round(w / density)) }, () => {
        const x = rnd() * w;
        const wave = h * (0.62 + 0.18 * Math.sin((x / w) * Math.PI * 1.6));
        return { x, y: wave + (rnd() - 0.5) * h * 0.7, r: 0.8 + rnd() * 1.6, vx: (rnd() - 0.5) * 0.22, vy: (rnd() - 0.5) * 0.14 };
      });
    }

    function frame() {
      ctx!.clearRect(0, 0, w, h);
      if (!reduce) {
        for (const p of pts) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -20) p.x = w + 20;
          if (p.x > w + 20) p.x = -20;
          if (p.y < -20 || p.y > h + 20) p.vy = -p.vy;
        }
      }
      ctx!.lineWidth = 0.8;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const a = pts[i];
          const b = pts[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 120) {
            ctx!.strokeStyle = `rgba(200,225,255,${0.3 * (1 - d / 120)})`;
            ctx!.beginPath();
            ctx!.moveTo(a.x, a.y);
            ctx!.lineTo(b.x, b.y);
            ctx!.stroke();
          }
        }
      }
      ctx!.fillStyle = "rgba(230,242,255,.8)";
      for (const p of pts) {
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.r, 0, 7);
        ctx!.fill();
      }
      // Voile à gauche pour garder le texte bien lisible
      const g = ctx!.createLinearGradient(0, 0, w * 0.6, 0);
      g.addColorStop(0, "rgba(23,44,88,.55)");
      g.addColorStop(1, "rgba(23,44,88,0)");
      ctx!.fillStyle = g;
      ctx!.fillRect(0, 0, w, h);
      if (!reduce && visible) raf = requestAnimationFrame(frame);
    }

    setup();
    frame();
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      setup();
      frame();
    });
    ro.observe(c);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible && !reduce) raf = requestAnimationFrame(frame);
    });
    io.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [density]);

  return <canvas ref={ref} className={className} aria-hidden />;
}
