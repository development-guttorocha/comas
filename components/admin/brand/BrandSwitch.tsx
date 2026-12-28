"use client";

import Link from "next/link";
import type { SocialTheme } from "@/lib/social/types";
import b from "./brand.module.css";

/** Liga e desliga a marca nas miniaturas e no post que vai ser criado. Quem ainda não montou a marca vê o atalho. */
export function BrandSwitch({ theme, ready, onChange }: { theme: SocialTheme; /** A marca salva está ligada nos posts novos. */ ready: boolean; onChange: (theme: SocialTheme) => void }) {
  if (!ready) return <Link href="/admin/boas-vindas" className={b.switchLink}>Usar as cores e fontes da minha marca</Link>;
  return (
    <label className={b.switch}>
      <input type="checkbox" checked={theme.useInPosts === true} onChange={e => onChange({ ...theme, useInPosts: e.target.checked })} />
      Com a minha marca
    </label>
  );
}
