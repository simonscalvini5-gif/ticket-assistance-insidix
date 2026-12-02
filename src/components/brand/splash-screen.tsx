"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { LoadingScreen } from "./loading-screen";

const KEY = "tdm-splash";

/** Écran de démarrage affiché au lancement du site (une fois par session de navigation). */
export function SplashScreen() {
  const [visible, setVisible] = useState(true);
  // Décision prise une seule fois (les effets peuvent s'exécuter deux fois en développement)
  const alreadyShown = useRef<boolean | null>(null);

  useEffect(() => {
    if (alreadyShown.current === null) {
      try {
        alreadyShown.current = sessionStorage.getItem(KEY) === "1";
        sessionStorage.setItem(KEY, "1");
      } catch {
        alreadyShown.current = false; // stockage indisponible : on affiche l'écran normalement
      }
    }
    const t = setTimeout(() => setVisible(false), alreadyShown.current ? 0 : 1300);
    return () => clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="splash-screen"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04, filter: "blur(6px)" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <LoadingScreen label="Bienvenue" progress="fill" className="z-[100]" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Script exécuté avant l'affichage : masque l'écran si déjà vu dans cette session. */
export const splashInlineScript = `try{if(sessionStorage.getItem('${KEY}')==='1')document.documentElement.setAttribute('data-splash','done')}catch(e){}`;
