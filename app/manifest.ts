import type { MetadataRoute } from "next";

// Fiche d'installation : nom, icone et plein ecran sur le telephone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Sen Business",
    short_name: "Sen Business",
    description: "Vos ventes, votre stock et vos dettes, au même endroit.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0B3B30",
    theme_color: "#0B3B30",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
