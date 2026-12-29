import type { Metadata } from "next";
import CoverStage from "@/components/social/CoverStage";
import { studioFontVars } from "@/components/admin/studio/studioFonts";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Palco vazio que o servidor abre para fotografar uma capa (`lib/social/coverRender.ts`). Sozinha, não mostra nada. */
export default function CoverPage() {
  return (
    <div className={studioFontVars}>
      <CoverStage />
    </div>
  );
}
