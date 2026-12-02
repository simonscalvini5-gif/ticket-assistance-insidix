"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { LoadingScreen } from "./loading-screen";

const KEY = "tdm-splash";

/** Écran de démarrage affiché au lancement du site (une fois par session de navigation). */
export function SplashScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let alreadyShown = false;
    try {
      alreadyShown = sessionStorage.getItem(KEY) === "1";
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* stockage indisponible : on affiche l'écran normalement */
    }
    const t = setTimeout(() => setVisible(false), alreadyShown ? 0 : 1300);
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
