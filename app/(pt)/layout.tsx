import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Sans, Fraunces, Lora, Plus_Jakarta_Sans, Space_Mono } from "next/font/google";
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

const studioMono = Space_Mono({
  variable: "--font-studio-mono",
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
});

const siteLora = Lora({
  variable: "--font-site-lora",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

const siteJakarta = Plus_Jakarta_Sans({
  variable: "--font-site-jakarta",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

const siteCormorant = Cormorant_Garamond({
  variable: "--font-site-cormorant",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "izibizi · Estúdio",
  description: "Estúdio editorial de criação de posts, vídeos, documentos e calendário.",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "izibizi",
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
      className={`${dmSans.variable} ${studioSerif.variable} ${studioMono.variable} ${siteLora.variable} ${siteJakarta.variable} ${siteCormorant.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans">{children}</body>
    </html>
  );
}
