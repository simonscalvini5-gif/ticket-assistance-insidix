import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { ThemeProvider } from "@/components/brand/theme";
import { SplashScreen, splashInlineScript } from "@/components/brand/splash-screen";
import { getAppearance } from "@/lib/settings";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const a = await getAppearance();
  return {
    title: { default: a.site_name, template: `%s · ${a.site_name}` },
    description: "Tickets d'assistance, problèmes et suggestions de l'atelier TDM",
    robots: { index: false, follow: false },
    icons: { icon: "/icon.png", apple: "/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eaf0f8" },
    { media: "(prefers-color-scheme: dark)", color: "#060a14" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const appearance = await getAppearance();
  const style = {
    "--brand": appearance.primary_color,
    "--logo-url": `url("${(appearance.logo_url || "/logo-tdm.png").replace(/"/g, "%22")}")`,
  } as CSSProperties;

  return (
    <html lang="fr" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`} style={style}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: splashInlineScript }} />
      </head>
      <body className="font-sans">
        <ThemeProvider>
          <div className="app-backdrop" aria-hidden>
            <span />
            <i />
          </div>
          <SplashScreen />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
