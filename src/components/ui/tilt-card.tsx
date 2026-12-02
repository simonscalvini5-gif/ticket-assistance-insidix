"use client";

import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import type { ReactNode, PointerEvent } from "react";
import { cn } from "@/lib/utils";

/**
 * Carte avec effet de profondeur : inclinaison 3D qui suit le pointeur et reflet lumineux.
 * Désactivé automatiquement si l'utilisateur préfère réduire les animations.
 */
export function TiltCard({
  children,
  className,
  intensity = 10,
  glare = true,
  depth = 30,
}: {
  children: ReactNode;
  className?: string;
  intensity?: number;
  glare?: boolean;
  depth?: number;
}) {
  const reduce = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 220, damping: 22 });
  const sy = useSpring(py, { stiffness: 220, damping: 22 });
  const rotateY = useTransform(sx, [0, 1], [-intensity, intensity]);
  const rotateX = useTransform(sy, [0, 1], [intensity, -intensity]);
  const gx = useTransform(sx, [0, 1], ["0%", "100%"]);
  const gy = useTransform(sy, [0, 1], ["0%", "100%"]);
  const glareBg = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgb(255 255 255 / 0.35), transparent 55%)`;
  // Profondeur uniquement au survol : au repos, aucun transform => texte parfaitement net
  const z = useSpring(0, { stiffness: 220, damping: 24 });

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (reduce || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
    z.set(depth);
  }
  function onLeave() {
    px.set(0.5);
    py.set(0.5);
    z.set(0);
  }

  return (
    <div style={{ perspective: 1000 }} className="h-full">
      <motion.div
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={reduce ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        whileHover={reduce ? undefined : { scale: 1.015 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        className={cn("relative h-full", className)}
      >
        <motion.div style={reduce ? undefined : { z, transformStyle: "preserve-3d" }} className="h-full">
          {children}
        </motion.div>
        {glare && !reduce && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 mix-blend-overlay transition-opacity duration-300 [div:hover>&]:opacity-100"
            style={{ background: glareBg }}
          />
        )}
      </motion.div>
    </div>
  );
}
