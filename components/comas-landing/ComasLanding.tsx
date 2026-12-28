import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import LandingNav from "./LandingNav";
import { Logo } from "./Logo";
import { AppWindow, BrandKit, CalendarMock, ChatPhone, FloatCard, SitePhone, StyleGrid } from "./Mockups";
import Reveal from "./Reveal";
import { CONTATO_HREF, focus, ghostButton, PEDIR_ESPACO_HREF, PEDIR_ESPACO_LABEL, primaryButton, t } from "./styles";
import TaglineReveal from "./TaglineReveal";

const TITLE = "izibizi · CMS: Creators Management System";
const DESCRIPTION =
  "Crie posts com IA na sua voz, organize modelos e mídia, agende no Instagram e mantenha o seu site, tudo num espaço só. Feito para creators.";

export function comasLandingMetadata(origin: string): Metadata {
  return {
    title: TITLE,
    description: DESCRIPTION,
    robots: { index: true, follow: true },
    alternates: { canonical: `${origin}/` },
    openGraph: { type: "website", locale: "pt_BR", siteName: "izibizi", title: TITLE, description: DESCRIPTION, url: `${origin}/` },
    twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
  };
}

const TOOLS_BEFORE = ["Bloco de notas para as ideias", "Editor de imagem para os posts", "Planilha para o calendário", "App para agendar", "Outra ferramenta para o site"];

const STEPS: Array<{ n: string; eyebrow: string; title: string; text: string; art: ReactNode }> = [
  {
    n: "01",
    eyebrow: "Identidade",
    title: "Ensine a sua marca uma vez",
    text: "Cores, fontes, @ e a persona que a IA vai usar para escrever. Tudo que o estúdio cria depois já sai com a sua cara.",
    art: <BrandKit className="mx-auto max-w-[360px]" />,
  },
  {
    n: "02",
    eyebrow: "Criar com IA",
    title: "Mande a ideia como numa conversa",
    text: "Texto, áudio, foto ou link. O estúdio devolve o carrossel, o post ou o story pronto para ajustar, com legenda e na sua voz.",
    art: <ChatPhone className="mx-auto" />,
  },
  {
    n: "03",
    eyebrow: "Modelos",
    title: "Escolha um estilo que não parece template",
    text: "Mais de 32 modelos em sete estilos editoriais. Trocar o estilo muda layout, tipografia e foto, e qualquer elemento pode ser ajustado no editor.",
    art: <StyleGrid className="mx-auto max-w-[380px]" />,
  },
  {
    n: "04",
    eyebrow: "Calendário e publicação",
    title: "Planeje a semana e deixe o Instagram com a gente",
    text: "Arraste posts para os dias, sincronize com o Google Calendar e agende a publicação no Instagram sem baixar arquivo nem copiar legenda.",
    art: <CalendarMock className="mx-auto max-w-[420px]" />,
  },
  {
    n: "05",
    eyebrow: "Site",
    title: "Tenha um site que se atualiza sozinho",
    text: "Página principal, links da bio e páginas de oferta num editor só. Os posts mais recentes aparecem lá sem você mexer. Use o endereço do izibizi ou o seu domínio.",
    art: <SitePhone className="mx-auto" />,
  },
];

const FACTS = [
  { value: "32+", label: "modelos de carrossel, post e story" },
  { value: "7", label: "estilos editoriais para trocar com um clique" },
  { value: "1", label: "espaço por marca, com equipe e site próprios" },
];

const TRUST = [
  "Cada espaço tem posts, mídia, chaves e conexões só dele",
  "O Instagram é conectado pela sua própria conta",
  "Use a sua chave de IA, válida só no seu espaço",
  "A equipe entra no espaço; chaves e conexões ficam com o dono",
];

const FAQ = [
  {
    q: "Preciso saber design para usar?",
    a: "Não. Os modelos já trazem layout, tipografia e elementos gráficos resolvidos. Você troca texto, foto e estilo, e ajusta qualquer elemento no editor quando quiser.",
  },
  {
    q: "Para quem é o izibizi?",
    a: "Para creators, pequenas marcas e times de conteúdo que publicam toda semana e querem ideia, post, agenda e site no mesmo lugar.",
  },
  {
    q: "Em quais redes dá para publicar?",
    a: "Hoje a publicação automática é no Instagram, conectado pela sua conta. Os posts também podem ser baixados como imagem para usar em outras redes.",
  },
  {
    q: "Posso trabalhar com a minha equipe?",
    a: "Pode. Cada espaço tem membros, e todos veem os mesmos posts, modelos, calendário e site. Só o dono mexe em chaves e conexões.",
  },
  {
    q: "Posso usar a minha própria chave de IA?",
    a: "Pode. O dono do espaço cadastra as chaves em Conexões, e elas valem só para aquele espaço.",
  },
  { q: "Quanto custa?", a: "Seu primeiro espaço é gratuito. Do segundo em diante, o espaço é pago e passa por aprovação, e a gente combina o valor com você antes de liberar." },
  { q: "Como peço meu espaço?", a: "Pelo botão Pedir meu espaço: você escolhe o endereço izibizi.app/sua-marca e manda seus dados. A aprovação leva até 5 dias e você recebe um e-mail para entrar." },
  {
    q: "Como eu começo?",
    a: "Peça o seu espaço pelo botão desta página. A gente abre o espaço com você, ajuda a montar a identidade e você já sai com os primeiros posts.",
  },
];

function Accent({ children }: { children: ReactNode }) {
  return <em className={t.accent}>{children}</em>;
}

export default function ComasLanding() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[#F7F6F2] text-[#190701] [color-scheme:light]">
      <a href="#conteudo" className={`${t.buttonSm} sr-only z-50 rounded-full bg-[#190701] px-4 py-2 text-[#F1EFE8] focus:not-sr-only focus:fixed focus:top-4 focus:left-4`}>
        Pular para o conteúdo
      </a>
      <LandingNav />

      <main id="conteudo">
        {/* Hero */}
        <section className="relative px-6 pt-36 md:pt-44">
          <div className="mx-auto max-w-[760px] text-center">
            <p className={`${t.caption4} m-0 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[#4A3F38] ring-1 ring-black/10`}>
              <span className="size-1.5 rounded-full bg-[#B4532A]" /> CMS: Creators Management System
            </p>
            <h1 className={`${t.heading1} mx-auto mt-6 mb-0 max-w-[680px]`}>
              Do rascunho ao feed,
              <br />
              <Accent>num só lugar.</Accent>
            </h1>
            <p className={`${t.body3} mx-auto mt-6 mb-0 max-w-[560px] text-[#4A3F38] md:text-lg`}>
              Crie posts com IA na sua voz, organize modelos e mídia, agende no Instagram e mantenha o seu site. Tudo no
              espaço da sua marca.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href={PEDIR_ESPACO_HREF} className={primaryButton}>
                {PEDIR_ESPACO_LABEL} <span aria-hidden>→</span>
              </Link>
              <a href="#como-funciona" className={ghostButton}>
                Ver como funciona
              </a>
            </div>
          </div>

          <div className="relative mx-auto mt-16 max-w-5xl md:mt-20">
            <AppWindow />
            <FloatCard title="Carrossel pronto" detail="5 slides na sua paleta" tone="accent" className="absolute -top-6 -left-4 hidden md:flex lg:-left-16" />
            <FloatCard title="Agendado no Instagram" detail="qui, 19h" className="absolute -right-4 -bottom-6 hidden md:flex lg:-right-16" />
          </div>
        </section>

        {/* Formatos */}
        <section aria-label="O que cabe no izibizi" className="mt-20 border-y border-[#E2DCD2] bg-white/60 px-6 py-8">
          <ul className={`${t.title4} m-0 mx-auto flex max-w-5xl list-none flex-wrap justify-center gap-x-8 gap-y-3 p-0 text-[#7A6E66]`}>
            {["Carrosséis", "Posts", "Stories", "Reels", "Calendário", "Publicação", "Site e links", "Mídia", "Equipe"].map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>

        {/* Problema */}
        <Reveal className="mx-auto grid max-w-6xl gap-12 px-6 py-24 md:grid-cols-2 md:items-center md:py-32">
          <div>
            <p className={`${t.eyebrow} m-0`}>O problema</p>
            <h2 className={`${t.heading2} mt-3 mb-0`}>
              Conteúdo não devia morar em <Accent>cinco abas</Accent>
            </h2>
            <p className={`${t.body3} mt-6 mb-0 max-w-[460px] text-[#4A3F38]`}>
              Cada troca de ferramenta custa tempo e o visual da marca se perde no caminho. O izibizi junta as etapas num
              espaço só, e a identidade que você define vale para tudo.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
              <p className={`${t.title4} m-0 text-[#7A6E66]`}>Hoje</p>
              <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0">
                {TOOLS_BEFORE.map((x) => (
                  <li key={x} className={`${t.body6} text-[#7A6E66] line-through decoration-[#B4532A]/60`}>
                    {x}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-[#190701] p-6 text-[#F1EFE8]">
              <p className={`${t.title4} m-0 text-[#F1EFE8]/70`}>Com o izibizi</p>
              <p className={`${t.heading5} mt-4 mb-0`}>Um espaço da sua marca</p>
              <p className={`${t.body6} mt-3 mb-0 text-[#F1EFE8]/80`}>Ideia, post, agenda, publicação e site, com a mesma identidade.</p>
            </div>
          </div>
        </Reveal>

        {/* Como funciona */}
        <section id="como-funciona" className="mx-auto max-w-6xl px-6 pb-12">
          <div className="mx-auto max-w-[680px] text-center">
            <p className={`${t.eyebrow} m-0`}>Como funciona</p>
            <h2 className={`${t.heading2} mt-3 mb-0`}>
              Da ideia ao feed, <Accent>passo a passo</Accent>
            </h2>
          </div>
          <ol className="m-0 mt-20 flex list-none flex-col gap-24 p-0 md:gap-32">
            {STEPS.map((s, i) => (
              <li key={s.n}>
                <Reveal className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
                  <div className={i % 2 ? "md:order-2" : ""}>
                    <div className="rounded-3xl bg-[#EEEAE2] px-6 py-12 md:px-10 md:py-16">{s.art}</div>
                  </div>
                  <div className={i % 2 ? "md:order-1" : ""}>
                    <p className={`${t.caption4} m-0 flex items-center gap-3 text-[#7A6E66]`}>
                      <span className="font-semibold text-[#190701]">{s.n}</span>
                      <span className="h-px w-8 bg-[#D5CDC2]" />
                      <span>{s.eyebrow}</span>
                    </p>
                    <h3 className={`${t.heading3} mt-4 mb-0 max-w-[460px]`}>{s.title}</h3>
                    <p className={`${t.body3} mt-4 mb-0 max-w-[460px] text-[#4A3F38]`}>{s.text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>

        {/* Tagline */}
        <section aria-label="Resumo" className="mt-24 bg-[#190701] px-6 py-24 text-[#F1EFE8] md:py-32">
          <div className="mx-auto max-w-6xl">
            <TaglineReveal lines={["Você cuida da ideia.", "O izibizi cuida do post,", "da agenda e do _site._"]} />
          </div>
        </section>

        {/* Números e confiança */}
        <Reveal className="mx-auto grid max-w-6xl gap-6 px-6 py-24 md:py-32">
          <div className="grid gap-6 sm:grid-cols-3">
            {FACTS.map((f) => (
              <div key={f.label} className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <p className={`${t.heading2} m-0`}>{f.value}</p>
                <p className={`${t.body6} mt-2 mb-0 text-[#7A6E66]`}>{f.label}</p>
              </div>
            ))}
          </div>
          <div className="rounded-3xl bg-white p-8 ring-1 ring-black/5 md:grid md:grid-cols-2 md:gap-12 md:p-12">
            <div>
              <p className={`${t.eyebrow} m-0`}>Seu espaço, suas regras</p>
              <h2 className={`${t.heading3} mt-3 mb-0`}>
                Seus dados ficam <Accent>no seu espaço</Accent>
              </h2>
            </div>
            <ul className="m-0 mt-8 flex list-none flex-col gap-4 p-0 md:mt-0">
              {TRUST.map((x) => (
                <li key={x} className={`${t.body3} flex gap-3 text-[#4A3F38]`}>
                  <svg viewBox="0 0 16 16" className="mt-1 size-4 shrink-0 text-[#1F7A55]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M3 8.5 6.5 12 13 4.5" />
                  </svg>
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        {/* FAQ */}
        <Reveal id="perguntas" className="mx-auto grid max-w-6xl gap-12 px-6 pb-24 md:grid-cols-[1fr_1.6fr] md:pb-32">
          <div>
            <p className={`${t.eyebrow} m-0`}>Perguntas</p>
            <h2 className={`${t.heading2} mt-3 mb-0`}>
              Antes de <Accent>começar</Accent>
            </h2>
            <p className={`${t.body3} mt-4 mb-0 text-[#4A3F38]`}>O que creators mais perguntam antes de pedir um espaço.</p>
          </div>
          <div className="border-t border-[#E2DCD2]">
            {FAQ.map((f) => (
              <details key={f.q} className="group border-b border-[#E2DCD2] py-5">
                <summary className={`${t.title2} flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg ${focus} [&::-webkit-details-marker]:hidden`}>
                  {f.q}
                  <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[#4A3F38] ring-1 ring-black/10 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className={`${t.body3} mt-3 mb-0 max-w-[600px] text-[#4A3F38]`}>{f.a}</p>
              </details>
            ))}
          </div>
        </Reveal>

        {/* CTA final */}
        <section className="px-6 pb-24">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-[#190701] px-6 py-20 text-center text-[#F1EFE8] md:py-24">
            <h2 className={`${t.heading1} mx-auto m-0 max-w-[680px]`}>
              Pronto para criar <Accent>com calma?</Accent>
            </h2>
            <p className={`${t.body3} mx-auto mt-6 mb-0 max-w-[480px] text-[#F1EFE8]/80`}>
              A gente abre o seu espaço com você e monta a identidade junto. Sem cadastro de cartão.
            </p>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <Link href={PEDIR_ESPACO_HREF} className={`${primaryButton} !bg-[#F1EFE8] !text-[#190701] hover:!bg-white`}>
                {PEDIR_ESPACO_LABEL} <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2DCD2] px-6 py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6">
          <Logo className="text-[24px]" />
          <nav aria-label="Rodapé">
            <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
              <li>
                <a href="#como-funciona" className={`${t.body6} rounded text-[#4A3F38] hover:text-[#190701] ${focus}`}>
                  Como funciona
                </a>
              </li>
              <li>
                <Link href="/admin/login" className={`${t.body6} rounded text-[#4A3F38] hover:text-[#190701] ${focus}`}>
                  Entrar
                </Link>
              </li>
              <li>
                <a href={CONTATO_HREF} className={`${t.body6} rounded text-[#4A3F38] hover:text-[#190701] ${focus}`}>
                  Contato
                </a>
              </li>
              <li>
                <Link href="/termos" className={`${t.body6} rounded text-[#4A3F38] hover:text-[#190701] ${focus}`}>
                  Termos de uso
                </Link>
              </li>
              <li>
                <Link href="/privacidade" className={`${t.body6} rounded text-[#4A3F38] hover:text-[#190701] ${focus}`}>
                  Privacidade
                </Link>
              </li>
            </ul>
          </nav>
          <p className={`${t.body6} m-0 w-full text-[#7A6E66] md:w-auto`}>© {new Date().getFullYear()} izibizi</p>
        </div>
      </footer>
    </div>
  );
}
