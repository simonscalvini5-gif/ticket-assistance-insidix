import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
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

export default async function RootLayout({ children }: { children: ReactNode }) {
  const appearance = await getAppearance();
  const style = {
    "--brand": appearance.primary_color,
    "--logo-url": `url("${(appearance.logo_url || "/logo-tdm.png").replace(/"/g, "%22")}")`,
  } as CSSProperties;

  return (
    <html lang="fr" suppressHydrationWarning style={style}>
      <head>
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
