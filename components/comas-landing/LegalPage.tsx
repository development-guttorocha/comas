import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { focus, t } from "./styles";

/** Shared layout for the public legal pages (/termos, /privacidade): simple header, readable column, footer. */
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#190701] [color-scheme:light]">
      <header className="border-b border-[#E2DCD2] px-6 py-5">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link href="/" className={`rounded-lg ${focus}`} aria-label="Dot Comas, página inicial">
            <Logo className="h-8 w-auto" />
          </Link>
          <Link href="/" className={`${t.buttonSm} rounded-full px-3 py-2 text-[#4A3F38] hover:text-[#190701] ${focus}`}>
            ← Voltar
          </Link>
        </div>
      </header>
      <main id="conteudo" className="px-6 py-16 md:py-24">
        <article
          className={`mx-auto max-w-3xl font-[family-name:var(--font-dm-sans)] text-base text-[#4A3F38] [&_a]:text-[#B4532A] [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-[#190701] [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#190701] [&_li]:mt-2 [&_p]:mt-3 [&_p]:text-pretty [&_strong]:text-[#190701] [&_ul]:list-disc [&_ul]:pl-5`}
        >
          <h1 className={`${t.heading2} m-0 text-[#190701]`}>{title}</h1>
          <p className={`${t.body6} mt-4 text-[#7A6E66]`}>Última atualização: {updated}</p>
          {children}
        </article>
      </main>
      <footer className="border-t border-[#E2DCD2] px-6 py-8">
        <nav aria-label="Rodapé" className="mx-auto flex max-w-3xl flex-wrap gap-6">
          <Link href="/termos" className={`${t.body6} rounded text-[#4A3F38] hover:text-[#190701] ${focus}`}>
            Termos de uso
          </Link>
          <Link href="/privacidade" className={`${t.body6} rounded text-[#4A3F38] hover:text-[#190701] ${focus}`}>
            Política de privacidade
          </Link>
          <span className={`${t.body6} text-[#7A6E66]`}>© {new Date().getFullYear()} Dot Comas</span>
        </nav>
      </footer>
    </div>
  );
}

/** Who runs the service. Placeholders until Gutto fills in the company details. */
export const LEGAL = {
  controller: "GUSTAVO ROCHA SOUZA BUENO LTDA - ME",
  document: "50.455.636/0001-04",
  address: "Osasco, SP, Brasil (atuação online em todo o território nacional)",
  email: "guttorsbueno@gmail.com",
  city: "Osasco, Estado de São Paulo",
  updated: "14 de dezembro de 2026",
};
