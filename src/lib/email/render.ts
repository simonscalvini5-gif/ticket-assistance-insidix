/** Rendu des modèles d'e-mails : variables entre accolades, ex. {numero}, {titre}, {lien}. */

export type TemplateVars = Record<string, string | number | null | undefined>;

export function renderTemplate(template: string, vars: TemplateVars): string {
  return template.replace(/\{([A-Za-z_]+)\}/g, (match, key: string) => {
    if (!(key in vars)) return match;
    const v = vars[key];
    return v == null ? "" : String(v);
  });
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)»"'])/g;

/** Texte brut → HTML sûr : paragraphes, retours à la ligne, liens cliquables. */
export function textToHtml(text: string): string {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((para) => {
      const html = escapeHtml(para)
        .replace(URL_RE, (url) => `<a href="${url}" style="color:inherit;text-decoration:underline;word-break:break-all">${url}</a>`)
        .replace(/\n/g, "<br>");
      return `<p style="margin:0 0 14px 0">${html}</p>`;
    })
    .join("");
}

/** Variables disponibles dans l'éditeur, avec une explication. */
export const VARIABLE_HELP: Record<string, string> = {
  numero: "Numéro du ticket (TDM-2026-0042)",
  titre: "Titre du ticket",
  type: "Type de demande",
  criticite: "Criticité (ex. Critique)",
  CRITICITE: "Criticité en majuscules (ex. CRITIQUE)",
  delai_cible: "Délai cible de la criticité",
  localisation: "Atelier › poste › machine",
  production_arretee: "Oui / Non",
  description: "Description complète du ticket",
  resume: "Résumé complet du ticket",
  createur: "Personne qui a créé le ticket",
  statut: "Nouveau statut",
  ancien_statut: "Statut précédent",
  details: "Détails (cause, action, motif…)",
  destinataire: "Prénom du destinataire",
  auteur: "Auteur du commentaire ou de la réponse",
  commentaire: "Texte du commentaire ou de la réponse",
  message: "Message saisi lors de l'envoi",
  expediteur: "Personne qui envoie",
  lien: "Lien direct vers le ticket (ou vers la page de mot de passe)",
  lien_reponse: "Lien sécurisé de réponse (sans compte)",
  expiration: "Date d'expiration du lien",
  prenom: "Prénom",
  nom: "Nom",
  email: "Adresse e-mail",
  site: "Nom du site",
};
