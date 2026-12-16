import type { Viewport } from "next";
import { Anton, Archivo_Black, Caveat, Great_Vibes } from "next/font/google";
import type { ReactNode } from "react";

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

const studioScript = Great_Vibes({
  variable: "--font-studio-script",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${studioDisplay.variable} ${studioHand.variable} ${studioCondensed.variable} ${studioScript.variable} min-h-dvh bg-comas-bg text-comas-ink [color-scheme:light]`}
    >
      {children}
    </div>
  );
}
