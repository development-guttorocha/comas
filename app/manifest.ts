import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "izibizi · Estúdio Editorial",
    short_name: "izibizi",
    description: "Estúdio de criação de posts, vídeos, documentos e calendário editorial.",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f5f3",
    theme_color: "#f7f5f3",
    lang: "pt-BR",
    icons: [
      {
        src: "/brand/izibizi-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
