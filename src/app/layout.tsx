import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import { GeistMono } from "geist/font/mono";
import "@fontsource/barlow/300.css";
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
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1428" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const appearance = await getAppearance();
  const style = {
    "--brand": appearance.primary_color,
    "--logo-url": `url("${(appearance.logo_url || "/logo-tdm.png").replace(/"/g, "%22")}")`,
  } as CSSProperties;

  return (
    <html lang="fr" suppressHydrationWarning className={GeistMono.variable} style={style}>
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
