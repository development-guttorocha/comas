import type { Metadata, Viewport } from "next";
import "@/app/globals.css";
import NotFound from "@/app/(pt)/not-found";

export const metadata: Metadata = {
  title: "Página não encontrada · Dot Comas",
  robots: { index: false, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f5f3",
};

export default function GlobalNotFound() {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="font-sans">
        <NotFound />
      </body>
    </html>
  );
}
