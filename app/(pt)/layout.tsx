import type { Metadata, Viewport } from "next";
import { Archivo_Black, Caveat, DM_Sans, Fraunces } from "next/font/google";
import "@/app/globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const studioSerif = Fraunces({
  variable: "--font-studio-serif",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const studioDisplay = Archivo_Black({
  variable: "--font-studio-display",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const studioHand = Caveat({
  variable: "--font-studio-hand",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Dot Comas · Estúdio",
  description: "Estúdio editorial de criação de posts, vídeos, documentos e calendário.",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "Dot Comas",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f5f3",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="pt-BR"
      className={`${dmSans.variable} ${studioSerif.variable} ${studioDisplay.variable} ${studioHand.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans">{children}</body>
    </html>
  );
}
