"use client";

import dynamic from "next/dynamic";

/** Chargement différé du canvas 3D (pas de rendu serveur, n'alourdit pas la page). */
export const Gear3DLazy = dynamic(() => import("./gear-3d"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse rounded-full bg-brand/10 blur-2xl" />,
});
