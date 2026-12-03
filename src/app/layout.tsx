import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow-semi-condensed/500.css";
import "@fontsource/barlow-semi-condensed/600.css";
import "@fontsource/barlow-semi-condensed/700.css";
import { ThemeProvider } from "@/components/brand/theme";
import { SplashScreen, splashInlineScript } from "@/components/brand/splash-screen";
import { getAppearance } from "@/lib/settings";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const a = await getAppearance();
  return {
    title: { default: a.site_name, template: `%s · ${a.site_name}` },
    description: "Tickets d'assistance, problèmes, suggestions et indicateurs Méthodes de l'atelier TDM by Insidix",
    robots: { index: false, follow: false },
    icons: { icon: "/icon.png", apple: "/apple-touch-icon.png" },
    manifest: undefined,
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d10" },
  ],
};

/**
 * Netlify insère un commentaire HTML (entouré de retours à la ligne) dans <head> de chaque page
 * publiée : React ne s'y attend pas et refait tout le rendu de la page (erreur d'hydratation #418).
 * On retire ce commentaire et les textes vides de <head> avant l'hydratation.
 */
const stripHostCommentScript = `try{Array.from(document.head.childNodes).forEach(function(n){if((n.nodeType===8&&/Netlify/i.test(n.data))||(n.nodeType===3&&!n.data.trim()))n.remove()})}catch(e){}`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const appearance = await getAppearance();
  const style = {
    "--brand": appearance.primary_color,
    "--logo-url": `url("${(appearance.logo_url || "/logo-tdm.png").replace(/"/g, "%22")}")`,
  } as CSSProperties;

  return (
    <html lang="fr" suppressHydrationWarning style={style}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: stripHostCommentScript }} />
        <script dangerouslySetInnerHTML={{ __html: splashInlineScript }} />
      </head>
      <body className="font-sans">
        <ThemeProvider>
          <SplashScreen />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
