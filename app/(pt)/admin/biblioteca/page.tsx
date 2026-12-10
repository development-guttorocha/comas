import type { Metadata } from "next";
import { AreaIndex } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Biblioteca · Dot Comas",
  robots: { index: false, follow: false },
};

export default function AdminBibliotecaPage() {
  return (
    <AreaIndex
      title="Biblioteca"
      subtitle="Tudo o que você guarda para usar nos posts."
      sections={[
        {
          title: "Arquivos",
          items: [
            { href: "/admin/midia", label: "Fotos", description: "Fotos enviadas, banco de imagens e remoção de fundo." },
            { href: "/admin/reels", label: "Vídeos", description: "Reels e Shorts com roteiro, trilha e ritmo." },
            { href: "/admin/documentos", label: "Documentos", description: "Aulas, notas e repertórios que viram posts." },
          ],
        },
      ]}
    />
  );
}
