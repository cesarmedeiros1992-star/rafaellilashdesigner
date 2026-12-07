import type { MetadataRoute } from "next";

/** PWA: permite "instalar" o app na tela inicial (cliente e ADM). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rafaelli Ribeiro Lash Designer",
    short_name: "Rafaelli Lash",
    description: "Agende sua extensão de cílios e acompanhe sua assinatura.",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF7F4",
    theme_color: "#B76E79",
    lang: "pt-BR",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Agendar", url: "/agendar" },
      { name: "Minha conta", url: "/minha-conta" },
      { name: "Painel ADM", url: "/admin" },
    ],
  };
}
