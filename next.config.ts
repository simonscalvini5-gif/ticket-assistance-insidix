import type { NextConfig } from "next";

const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return undefined;
  }
})();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Pas de fichier AGENTS.md généré automatiquement
  agentRules: false,
  experimental: {
    // Envoi de photos depuis les formulaires serveur (demande d'infos externe)
    serverActions: { bodySizeLimit: "12mb" },
  },
  images: {
    remotePatterns: supabaseHost ? [{ protocol: "https", hostname: supabaseHost }, { protocol: "http", hostname: supabaseHost }] : [],
  },
  // Anciennes adresses de la découpe (avant la séparation goulottes / profilés et le regroupement des paramètres)
  async redirects() {
    return [
      { source: "/decoupe/methode/parametres", destination: "/methode/parametres/decoupe-sections", permanent: false },
      { source: "/decoupe/methode", destination: "/decoupe/appro", permanent: false },
      { source: "/decoupe/methode/:path*", destination: "/decoupe/:path*", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
      {
        // Les liens de réponse externes contiennent un jeton : jamais indexés ni mis en cache
        source: "/reponse/:token*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};

export default nextConfig;
