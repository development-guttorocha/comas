import type { Metadata, Viewport } from "next";
import { Anton, Archivo_Black, Caveat, DM_Sans, Fraunces, Great_Vibes, Space_Mono } from "next/font/google";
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

const studioCondensed = Anton({
  variable: "--font-studio-condensed",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const studioMono = Space_Mono({
  variable: "--font-studio-mono",
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
});

const studioScript = Great_Vibes({
  variable: "--font-studio-script",
  weight: "400",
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
      className={`${dmSans.variable} ${studioSerif.variable} ${studioDisplay.variable} ${studioHand.variable} ${studioCondensed.variable} ${studioMono.variable} ${studioScript.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans">{children}</body>
    </html>
  );
}
