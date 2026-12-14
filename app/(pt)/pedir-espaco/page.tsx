import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/comas-landing/Logo";
import SpaceRequestForm from "@/components/comas-landing/SpaceRequestForm";
import { focus, t } from "@/components/comas-landing/styles";
import { APPROVAL_DAYS } from "@/lib/landing/spaceRequest";

export const metadata: Metadata = {
  title: "Pedir meu espaço · izibizi",
  description: `Peça seu espaço no izibizi. A aprovação leva até ${APPROVAL_DAYS} dias e o izibizi está gratuito por tempo limitado.`,
  robots: { index: true, follow: true },
};

const STEPS = [
  { n: "01", title: "Você envia o pedido", text: "Escolha o endereço e conte quem você é." },
  { n: "02", title: `A gente aprova em até ${APPROVAL_DAYS} dias`, text: "Conferimos os dados e montamos seu espaço." },
  { n: "03", title: "Você recebe o acesso", text: "Chega um e-mail para entrar e começar a criar." },
];

export default function PedirEspacoPage() {
  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#190701] [color-scheme:light]">
      <header className="border-b border-[#E2DCD2] px-6 py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className={`rounded-lg ${focus}`} aria-label="izibizi, página inicial">
            <Logo className="text-[28px]" />
          </Link>
          <Link href="/" className={`${t.buttonSm} rounded-full px-3 py-2 text-[#4A3F38] hover:text-[#190701] ${focus}`}>
            ← Voltar
          </Link>
        </div>
      </header>

      <main id="conteudo" className="px-6 py-14 md:py-20">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="lg:sticky lg:top-10 lg:self-start">
            <p className={`${t.eyebrow} m-0`}>Pedir meu espaço</p>
            <h1 id="pedido-titulo" className={`${t.heading2} mt-3 mb-0`}>
              Seu espaço no izibizi, <span className={t.accent}>com o seu nome.</span>
            </h1>
            <p id="pedido-intro" className={`${t.body3} mt-5 max-w-md text-[#4A3F38]`}>
              Cada creator tem um espaço próprio, com marca, posts, agenda e site no endereço que você escolher.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="rounded-2xl bg-[#190701] p-5 text-[#F1EFE8]">
                <p className={`${t.title3} m-0`}>Gratuito por tempo limitado</p>
                <p className={`${t.body6} mt-1 mb-0 text-[#F1EFE8]/75`}>
                  Quem entra agora usa sem pagar. Se planos pagos chegarem, você fica sabendo antes e só paga se escolher um.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2DCD2] bg-white p-5">
                <p className={`${t.title3} m-0`}>Aprovação em até {APPROVAL_DAYS} dias</p>
                <p className={`${t.body6} mt-1 mb-0 text-[#4A3F38]`}>
                  Cada pedido passa por uma pessoa da equipe. Você recebe um e-mail quando o espaço estiver pronto.
                </p>
              </div>
            </div>

            <ol className="mt-10 grid list-none gap-5 p-0">
              {STEPS.map(s => (
                <li key={s.n} className="flex gap-4">
                  <span className={`${t.caption4} mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F3E2D6] text-[#B4532A]`}>
                    {s.n}
                  </span>
                  <div>
                    <p className={`${t.title4} m-0`}>{s.title}</p>
                    <p className={`${t.body6} mt-0.5 mb-0 text-[#7A6E66]`}>{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <section aria-labelledby="pedido-titulo">
            <SpaceRequestForm />
          </section>
        </div>
      </main>

      <footer className="border-t border-[#E2DCD2] px-6 py-8">
        <nav aria-label="Rodapé" className="mx-auto flex max-w-6xl flex-wrap gap-6">
          <Link href="/termos" className={`${t.body6} rounded text-[#4A3F38] hover:text-[#190701] ${focus}`}>
            Termos de uso
          </Link>
          <Link href="/privacidade" className={`${t.body6} rounded text-[#4A3F38] hover:text-[#190701] ${focus}`}>
            Política de privacidade
          </Link>
          <span className={`${t.body6} text-[#7A6E66]`}>© {new Date().getFullYear()} izibizi</span>
        </nav>
      </footer>
    </div>
  );
}
