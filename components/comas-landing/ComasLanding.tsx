import type { Metadata } from "next";
import { Fraunces } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarCard, ChatPhone, CommaRibbon, HERO_RIBBON, IdentityCard, Mascot, PostFan, SiteCard, Sparkle, STEPS_RIBBON } from "./Illustrations";
import LandingNav from "./LandingNav";
import { Logo } from "./Logo";
import Reveal from "./Reveal";
import { focus, PALETTE, PEDIR_ESPACO_HREF, PEDIR_ESPACO_LABEL, primaryButton, t } from "./styles";
import TaglineReveal from "./TaglineReveal";

/** Soft, chunky display serif for the landing headings only. */
const landingDisplay = Fraunces({
  variable: "--font-landing-display",
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
  display: "swap",
});

const TITLE = "Dot Comas · O CMS social dos creators";
const DESCRIPTION =
  "Crie posts com IA na sua voz, organize modelos e mídia, agende no Instagram e mantenha o seu site, tudo num espaço só. Feito por creators, para creators.";

export function comasLandingMetadata(origin: string): Metadata {
  return {
    title: TITLE,
    description: DESCRIPTION,
    robots: { index: true, follow: true },
    alternates: { canonical: `${origin}/` },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: "Dot Comas",
      title: TITLE,
      description: DESCRIPTION,
      url: `${origin}/`,
      images: [{ url: `${origin}/comas/post-dica.webp`, width: 319, height: 400, alt: "Post criado no Dot Comas" }],
    },
    twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
  };
}

const FEATURES: Array<{ eyebrow: string; title: string; text: string; art: ReactNode }> = [
  {
    eyebrow: "Identidade",
    title: "A IA escreve com a sua voz",
    text: "Defina cores, fontes e a persona do seu perfil uma vez. Cada ideia que você manda vira post já com a sua cara, então você revisa em vez de reescrever.",
    art: <IdentityCard className="py-8" />,
  },
  {
    eyebrow: "Modelos",
    title: "Posts que não parecem template",
    text: "Mais de 32 modelos de carrossel, post único e story em sete estilos editoriais. Trocar o estilo muda layout, tipografia e foto, não só a cor.",
    art: <PostFan />,
  },
  {
    eyebrow: "Calendário",
    title: "A semana inteira num olhar",
    text: "Arraste os posts para os dias, sincronize com o Google Calendar e deixe a publicação no Instagram agendada de dentro do estúdio.",
    art: <CalendarCard className="py-10" />,
  },
  {
    eyebrow: "Site",
    title: "O seu site, no mesmo lugar",
    text: "Página principal, turmas e links da bio num editor só, com os posts mais recentes aparecendo sozinhos. Use o endereço do Comas ou o seu domínio.",
    art: <SiteCard className="py-8" />,
  },
];

const EXTRAS = ["Reels com roteiro", "Documentos e aulas", "Biblioteca de mídia", "Remover fundo", "Equipe no espaço", "Domínio próprio"];

const STEPS = [
  { title: "Monte a sua identidade", text: "Paleta, fontes, @ e a persona que a IA vai usar.", pose: "wave" as const, shoe: PALETTE.pink, tilt: "-rotate-2" },
  { title: "Mande uma ideia", text: "Texto, áudio, foto ou link. O estúdio devolve o post pronto para ajustar.", pose: "phone" as const, shoe: PALETTE.butter, tilt: "rotate-1 md:-translate-y-6" },
  { title: "Agende e publique", text: "Coloque no calendário e deixe o Instagram e o site com a gente.", pose: "cheer" as const, shoe: PALETTE.violet, tilt: "rotate-2" },
];

const FAQ = [
  {
    q: "Preciso saber design para usar?",
    a: "Não. Os modelos já trazem layout, tipografia e elementos gráficos resolvidos. Você troca texto, foto e estilo, e ajusta qualquer elemento no editor quando quiser.",
  },
  {
    q: "Em quais redes dá para publicar?",
    a: "Hoje a publicação automática é no Instagram, conectado pela sua conta. Os posts também podem ser baixados como imagem para outras redes.",
  },
  {
    q: "Posso trabalhar com a minha equipe?",
    a: "Pode. Cada espaço tem membros, e todos veem os mesmos posts, modelos, calendário e site. Só o dono mexe em chaves e conexões.",
  },
  {
    q: "Meus posts ficam separados dos de outros creators?",
    a: "Ficam. Cada espaço tem posts, mídia, identidade, chaves e conexões próprias. Nada de um espaço aparece em outro.",
  },
  {
    q: "Posso usar a minha própria chave de IA?",
    a: "Pode. O dono do espaço cadastra as chaves em Conexões, e elas valem só para aquele espaço.",
  },
  { q: "Quanto custa?", a: "{{preco}}" },
  {
    q: "Como eu começo?",
    a: "Peça o seu espaço pelo botão desta página. A gente abre o espaço com você, ajuda a montar a identidade e você já sai com os primeiros posts.",
  },
];

function Pill({ children }: { children: ReactNode }) {
  return <p className={`${t.caption3} m-0 inline-block rounded-full border-2 border-[#190701] bg-white px-3 py-1 text-[#190701]`}>{children}</p>;
}

export default function ComasLanding() {
  return (
    <div
      className={`${landingDisplay.variable} min-h-screen overflow-x-clip bg-[linear-gradient(180deg,#E9D9FF_0%,#F6D3F0_22%,#FFD6DE_45%,#FFDCC2_68%,#FFEDB0_100%)] text-[#190701] [color-scheme:light]`}
    >
      <a href="#conteudo" className={`${t.buttonSm} sr-only z-50 rounded-full bg-[#190701] px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-4 focus:left-4`}>
        Pular para o conteúdo
      </a>
      <LandingNav />

      <main id="conteudo">
        {/* Hero */}
        <section className="relative isolate pt-32 pb-8 md:pt-40 md:pb-16">
          <CommaRibbon d={HERO_RIBBON} className="absolute inset-x-0 bottom-0 -z-10 aspect-[12/7] w-full" />
          <Sparkle className="absolute top-36 left-[6%] size-6 md:size-8" />
          <Sparkle className="absolute top-[30%] left-[50%] hidden size-5 md:block" color={PALETTE.butter} />
          <Sparkle className="absolute top-28 right-[8%] size-10" />
          <div className="mx-auto grid max-w-6xl gap-12 px-6 pb-24 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-start md:pb-40">
            <div>
              <Pill>Para creators, por creators</Pill>
              <h1 className={`${t.heading1} mt-6 mb-0 max-w-[680px]`}>
                O CMS social
                <br />
                dos creators
              </h1>
              <p className={`${t.body3} mt-6 mb-0 max-w-[520px] md:text-lg`}>
                Crie, organize, agende e publique os seus posts, reels e o seu site num espaço só. Você manda a ideia como numa
                conversa e o Dot Comas devolve o post pronto, com a sua cara.
              </p>
              <div className="mt-8">
                <a href={PEDIR_ESPACO_HREF} className={primaryButton}>
                  {PEDIR_ESPACO_LABEL} <span aria-hidden>→</span>
                </a>
              </div>
              <p className={`${t.body6} mt-4 mb-0 text-[#4A403A]`}>32+ modelos em 7 estilos · publicação no Instagram</p>
            </div>
            <div className="relative mx-auto">
              <ChatPhone className="relative z-10 rotate-3" />
              <Mascot pose="wave" className="absolute -bottom-20 -left-10 z-20 w-32 md:-left-32 md:w-44" />
            </div>
          </div>
        </section>

        {/* Recursos */}
        <section id="recursos" className="mx-auto max-w-6xl px-6 py-24">
          <div className="text-center">
            <Pill>Recursos</Pill>
            <h2 className={`${t.heading2} mx-auto mt-4 mb-0 max-w-[680px]`}>Tudo que um creator gerencia</h2>
          </div>
          <div className="mt-16 flex flex-col gap-24">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} className="grid items-center gap-10 md:grid-cols-2">
                <div className={i % 2 ? "md:order-2" : ""}>{f.art}</div>
                <div className={`max-w-[440px] ${i % 2 ? "md:order-1 md:justify-self-end" : ""}`}>
                  <p className={`${t.caption3} m-0 text-[#7C5CFF]`}>{f.eyebrow}</p>
                  <h3 className={`${t.heading3} mt-2 mb-0`}>{f.title}</h3>
                  <p className={`${t.body3} mt-4 mb-0 text-[#4A403A]`}>{f.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-24 text-center">
            <p className={`${t.title3} m-0`}>E mais:</p>
            <ul className="m-0 mt-4 flex list-none flex-wrap justify-center gap-2 p-0">
              {EXTRAS.map((x) => (
                <li key={x} className={`${t.body6} rounded-full border-2 border-[#190701] bg-white px-4 py-2 font-semibold`}>
                  {x}
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {/* Tagline */}
        <section aria-label="Resumo" className="mx-auto max-w-6xl px-6 py-24">
          <TaglineReveal lines={["Você manda a ideia.", "O Comas transforma em post,", "agenda a publicação", "e leva para o seu site."]} />
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="relative isolate py-24">
          <CommaRibbon d={STEPS_RIBBON} height={300} className="absolute inset-x-0 top-1/2 -z-10 aspect-[4/1] w-full" />
          <div className="mx-auto max-w-6xl px-6">
            <div className="text-center">
              <Pill>Como funciona</Pill>
              <h2 className={`${t.heading2} mx-auto mt-4 mb-0 max-w-[680px]`}>Da ideia ao feed em 3 passos</h2>
            </div>
            <ol className="m-0 mt-16 grid list-none gap-8 p-0 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className={`rounded-3xl border-[3px] border-[#190701] bg-[#FFF8EC] p-6 text-center shadow-[0_6px_0_#190701] ${s.tilt}`}>
                  <p className={`${t.caption3} m-0 text-[#6E635C]`}>Passo {i + 1}</p>
                  <Mascot pose={s.pose} shoe={s.shoe} className="mx-auto my-4 h-36 w-auto" />
                  <h3 className={`${t.heading5} m-0`}>{s.title}</h3>
                  <p className={`${t.body6} mt-2 mb-0 text-[#4A403A]`}>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Prova */}
        <Reveal className="mx-auto max-w-4xl px-6 py-24 text-center">
          <Pill>Em uso</Pill>
          <h2 className={`${t.heading3} mx-auto mt-4 mb-0 max-w-[680px]`}>Nasceu dentro de um perfil de verdade</h2>
          <p className={`${t.body3} mx-auto mt-4 mb-0 max-w-[560px] text-[#4A403A]`}>
            O Dot Comas foi construído para o Texto em Ciclo, um perfil de ensino de redação. Os posts desta página saíram do
            estúdio, e o site deles roda no próprio Comas.
          </p>
          <Link
            href="/texto-em-ciclo"
            className={`${t.buttonSm} mt-6 inline-flex items-center gap-2 rounded-full border-2 border-[#190701] bg-white px-4 py-2 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:translate-y-px ${focus}`}
          >
            Ver o site do Texto em Ciclo <span aria-hidden>→</span>
          </Link>
        </Reveal>

        {/* FAQ */}
        <Reveal id="perguntas" className="mx-auto max-w-3xl px-6 py-24">
          <div className="text-center">
            <Pill>Perguntas</Pill>
            <h2 className={`${t.heading2} mt-4 mb-0`}>Ficou alguma dúvida?</h2>
          </div>
          <div className="mt-12 flex flex-col gap-4">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl border-2 border-[#190701] bg-white px-5 py-4 shadow-[0_4px_0_#190701]">
                <summary className={`${t.title2} flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg ${focus} [&::-webkit-details-marker]:hidden`}>
                  {f.q}
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-[#190701] bg-[#FFD84D] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className={`${t.body3} mt-3 mb-0 text-[#4A403A]`}>{f.a}</p>
              </details>
            ))}
          </div>
        </Reveal>

        {/* CTA final */}
        <section className="relative isolate mx-auto max-w-6xl px-6 pt-24 pb-16 text-center">
          <Sparkle className="absolute top-16 left-[12%] hidden size-8 md:block" />
          <Sparkle className="absolute top-32 right-[14%] hidden size-6 md:block" color={PALETTE.violet} />
          <Mascot pose="cheer" shoe={PALETTE.violet} className="absolute top-6 left-2 hidden w-32 -rotate-12 md:block" />
          <Mascot pose="phone" shoe={PALETTE.pink} className="absolute top-28 right-2 hidden w-32 rotate-6 md:block" />
          <h2 className={`${t.heading1} mx-auto m-0 max-w-[680px]`}>
            Seu conteúdo,
            <br />
            do rascunho ao feed
          </h2>
          <p className={`${t.body3} mx-auto mt-6 mb-0 max-w-[520px]`}>
            A gente abre o seu espaço junto com você. Sem cadastro de cartão.
          </p>
          <a href={PEDIR_ESPACO_HREF} className={`${primaryButton} ${t.buttonLg} mt-10 w-full max-w-3xl py-4`}>
            {PEDIR_ESPACO_LABEL} <span aria-hidden>→</span>
          </a>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8">
        <Logo className="h-6 w-auto" />
        <nav aria-label="Rodapé">
          <ul className="m-0 flex list-none gap-4 p-0">
            <li>
              <Link href="/admin/login" className={`${t.body6} rounded hover:opacity-60 ${focus}`}>
                Entrar
              </Link>
            </li>
            <li>
              <a href={PEDIR_ESPACO_HREF} className={`${t.body6} rounded hover:opacity-60 ${focus}`}>
                Contato
              </a>
            </li>
          </ul>
        </nav>
        <p className={`${t.body6} m-0 w-full text-[#6E635C] md:w-auto`}>© {new Date().getFullYear()} Dot Comas</p>
      </footer>
    </div>
  );
}
