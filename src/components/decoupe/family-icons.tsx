/** Pictogrammes au trait (couleur du texte) des deux familles, pour les onglets. */
export function GoulotteIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M4 6v13h16V6" />
      <path d="M2.5 6h19" />
      <path d="M8 10v6M12 10v6M16 10v6" />
    </svg>
  );
}

export function ProfileIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
      <path d="M10 3.5v3h4v-3M10 20.5v-3h4v3M3.5 10h3v4h-3M20.5 10h-3v4h3" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}
