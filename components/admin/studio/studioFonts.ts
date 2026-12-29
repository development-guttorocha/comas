import { Anton, Archivo_Black, Caveat, Great_Vibes } from "next/font/google";

/** Fontes da casa usadas nas artes, além das do layout raiz: valem para o admin e para a página que gera as capas. */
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

export const studioFontVars = `${studioDisplay.variable} ${studioHand.variable} ${studioCondensed.variable} ${studioScript.variable}`;
