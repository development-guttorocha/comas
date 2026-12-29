import type { Viewport } from "next";
import type { ReactNode } from "react";
import { studioFontVars } from "@/components/admin/studio/studioFonts";

export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${studioFontVars} min-h-dvh bg-comas-bg text-comas-ink [color-scheme:light]`}
    >
      {children}
    </div>
  );
}
