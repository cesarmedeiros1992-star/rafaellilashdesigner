import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Inter } from "next/font/google";
import { getSettings } from "@/lib/data";
import { PwaRegister } from "@/components/site/pwa-register";
import "./globals.css";

// Bodoni Moda: Cormorant (1ª opção) desenha o acento circunflexo deslocado (você, avô) no Chromium
const serif = Bodoni_Moda({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-bodoni", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: s.studio_name, template: `%s · ${s.studio_name}` },
    description: `${s.tagline ?? "Extensão de cílios"} — Fazenda Rio Grande e Curitiba. Agende online.`,
    applicationName: s.studio_name,
    appleWebApp: { capable: true, title: "Rafaelli Lash", statusBarStyle: "default" },
    icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = { themeColor: "#FBF7F4", width: "device-width", initialScale: 1 };

/** Cores configuráveis no painel ADM viram variáveis CSS */
function paletteCss(p: { primary: string; accent: string; background: string; surface: string; text: string }) {
  const safe = (c: string, fb: string) => (/^#[0-9a-fA-F]{3,8}$/.test(c ?? "") ? c : fb);
  return `:root{--brand-primary:${safe(p.primary, "#B76E79")};--brand-accent:${safe(p.accent, "#C9A15B")};--brand-bg:${safe(p.background, "#FBF7F4")};--brand-surface:${safe(p.surface, "#F3E7E1")};--brand-text:${safe(p.text, "#2B2024")}}`;
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const s = await getSettings();
  return (
    <html lang="pt-BR" className={`${serif.variable} ${sans.variable}`}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: paletteCss(s.palette) }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
