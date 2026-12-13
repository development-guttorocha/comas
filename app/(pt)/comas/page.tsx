/* eslint-disable @next/next/no-img-element -- small static post samples, already sized. */
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import LandingNav from "@/components/comas-landing/LandingNav";
import Reveal from "@/components/comas-landing/Reveal";
import TaglineReveal from "@/components/comas-landing/TaglineReveal";
import { PEDIR_ESPACO_HREF, PEDIR_ESPACO_LABEL, primaryButton, t } from "@/components/comas-landing/styles";
import { resolveRequestSiteOrigin } from "@/lib/seo";

const TITLE = "Dot Comas · Estúdio editorial para quem posta toda semana";
const DESCRIPTION =
  "Crie posts com IA na voz da sua marca, escolha entre sete estilos editoriais, agende no calendário e publique no Instagram. Cada marca tem o seu espaço, com equipe e site próprios.";

export async function generateMetadata(): Promise<Metadata> {
  const origin = resolveRequestSiteOrigin(await headers());
  return {
    title: TITLE,
    description: DESCRIPTION,
    robots: { index: true, follow: true },
    alternates: { canonical: `${origin}/comas` },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: "Dot Comas",
      title: TITLE,
      description: DESCRIPTION,
      url: `${origin}/comas`,
      images: [{ url: `${origin}/comas/post-dica.webp`, width: 319, height: 400, alt: "Post em estilo colagem criado no Dot Comas" }],
    },
    twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
  };
}

const POSTS = [
  { src: "/comas/post-dica.webp", alt: "Capa de carrossel em colagem: uma troca que deixa sua frase mais clara" },
  { src: "/comas/post-passo.webp", alt: "Capa de carrossel amarela: como revisar um parágrafo em 3 minutos" },
  { src: "/comas/post-mito.webp", alt: "Capa de carrossel rosa: 3 coisas que te contaram sobre redação" },
  { src: "/comas/post-noite.webp", alt: "Capa de carrossel escura: como esse tema chegou até a prova de hoje" },
];

const STYLES = ["Colagem", "Pôster", "Zine", "Duotone", "Numerada", "Rosa e bordô", "Máquina de escrever"];

const BENEFITS = [
  {
    title: "A IA escreve com a sua voz",
    text: "Na Identidade você define cores, fontes e a persona da marca. Cada post gerado parte dessas escolhas, então você revisa em vez de reescrever.",
  },
  {
    title: "Sete estilos editoriais de verdade",
    text: "Mais de 32 modelos de carrossel, post único e story em colagem, pôster, zine e outros. Trocar o visual muda layout, tipografia e foto, não só a cor.",
  },
  {
    title: "Um calendário para a semana inteira",
    text: "Veja o que sai nos próximos sete dias, arraste posts sem data para a agenda e sincronize com o Google Calendar.",
  },
  {
    title: "Publicação direto no Instagram",
    text: "Conecte a conta uma vez e agende a publicação de dentro do estúdio, sem baixar arquivos nem copiar legenda.",
  },
  {
    title: "Um site que acompanha a marca",
    text: "Página principal, turmas e links da bio no mesmo editor, num endereço próprio dentro do Comas ou no seu domínio.",
  },
];

const STEPS = [
  { n: "01", title: "Monte a identidade", text: "Cores, fontes, @ e a persona que a IA vai usar. Leva alguns minutos e vale para tudo que vem depois." },
  { n: "02", title: "Comece por uma ideia", text: "Mande um texto, um áudio, uma foto ou um link. O estúdio propõe o post no estilo que você escolher, pronto para ajustar." },
  { n: "03", title: "Agende e publique", text: "Coloque o post no calendário e deixe a publicação no Instagram marcada. O site da marca mostra os posts mais recentes." },
];

const FAQ = [
  {
    q: "Preciso saber design para usar?",
    a: "Não. Os modelos já trazem layout, tipografia e elementos gráficos resolvidos. Você troca o texto, a foto e o estilo, e pode ajustar qualquer elemento no editor quando quiser.",
  },
  {
    q: "Em quais redes dá para publicar?",
    a: "Hoje a publicação automática é no Instagram, conectado pela sua conta. Os posts também podem ser baixados como imagem para usar em outras redes.",
  },
  {
    q: "Posso trabalhar com outras pessoas no mesmo espaço?",
    a: "Sim. Cada espaço tem membros. Todos veem os mesmos posts, modelos, calendário e site, e só o dono mexe nas chaves e conexões.",
  },
  {
    q: "Meus posts e dados ficam separados dos de outras marcas?",
    a: "Ficam. Cada espaço tem posts, mídia, identidade, chaves e conexões próprias. Nada de um espaço aparece em outro.",
  },
  {
    q: "Posso usar minha própria chave de IA?",
    a: "Pode. O dono do espaço cadastra as chaves dos serviços de IA em Conexões, e elas valem só para aquele espaço.",
  },
  {
    q: "O site pode ter domínio próprio?",
    a: "Pode. O site do espaço tem um endereço próprio dentro do Comas e também pode responder no seu domínio depois que ele é ligado ao espaço.",
  },
  {
    q: "Quanto custa?",
    a: "{{preco}}",
  },
  {
    q: "Como eu começo?",
    a: "Peça o seu espaço pelo botão desta página. A gente abre o espaço com você, ajuda a montar a identidade e você já sai com os primeiros posts.",
  },
];

function Section({ n, label, title, children }: { n: string; label: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="grid gap-6 border-t border-comas-ink pt-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10">
      <p className={`${t.caption5} m-0 flex gap-3 text-comas-ink-muted`}>
        <span className="text-comas-ink">{n}</span>
        <span>{label}</span>
      </p>
      <div>
        <h2 className={`${t.heading3} m-0 max-w-[680px] text-comas-ink`}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export default function ComasLandingPage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-comas-bg text-comas-ink [color-scheme:light]">
      <a
        href="#conteudo"
        className={`${t.buttonSm} sr-only z-50 rounded-full bg-comas-ink px-4 py-2 text-comas-bg focus:not-sr-only focus:fixed focus:top-4 focus:left-4`}
      >
        Pular para o conteúdo
      </a>
      <LandingNav />

      <main id="conteudo">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl gap-12 px-6 pt-32 pb-20 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center md:pt-40 md:pb-24">
          <div>
            <p className={`${t.caption3} m-0 inline-block bg-comas-ink px-2 py-1 text-comas-bg`}>Estúdio editorial para criadores</p>
            <h1 className={`${t.heading1} mt-6 mb-0 max-w-[680px] bg-linear-to-r from-[#000000] to-[#666666] bg-clip-text text-transparent`}>
              Posts, agenda e site
              <br />
              da sua marca <em className="italic">num só</em>
              <br />
              estúdio
            </h1>
            <p className={`${t.body3} mt-6 mb-0 max-w-[680px] text-comas-ink-soft md:text-lg`}>
              Para quem produz conteúdo toda semana. Você escreve a ideia, a IA monta o post no estilo da sua marca, e o
              mesmo lugar agenda no Instagram e atualiza o seu site.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a href={PEDIR_ESPACO_HREF} className={primaryButton}>
                {PEDIR_ESPACO_LABEL} <span aria-hidden>→</span>
              </a>
            </div>
            <p className={`${t.caption5} mt-6 mb-0 text-comas-ink-muted`}>32+ modelos · 7 estilos · carrossel, post e story</p>
          </div>

          <div className="relative mx-auto h-[340px] w-full max-w-[420px] md:h-[440px]" aria-label="Exemplos de posts feitos no Dot Comas" role="img">
            {POSTS.map((p, i) => {
              const place = [
                "left-0 top-6 -rotate-6",
                "left-[26%] top-0 rotate-3",
                "left-[8%] top-[34%] rotate-2",
                "left-[38%] top-[30%] -rotate-3",
              ][i];
              return (
                <img
                  key={p.src}
                  src={p.src}
                  alt={p.alt}
                  width={319}
                  height={400}
                  loading={i < 2 ? "eager" : "lazy"}
                  className={`absolute ${place} w-[52%] rounded-sm shadow-comas-float transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:z-10 hover:-translate-y-2`}
                />
              );
            })}
          </div>
        </section>

        {/* Faixa de estilos (prova) */}
        <div className="border-y border-comas-ink bg-comas-ink py-3 text-comas-bg">
          <ul className={`${t.caption5} m-0 mx-auto flex max-w-6xl list-none flex-wrap justify-center gap-x-6 gap-y-2 px-6`}>
            {STYLES.map((s) => (
              <li key={s}>✳ {s}</li>
            ))}
          </ul>
        </div>

        <div className="mx-auto flex max-w-6xl flex-col gap-24 px-6 py-24">
          {/* Problema → solução */}
          <Reveal>
            <Section
              n="01"
              label="O problema"
              title={
                <>
                  Hoje o conteúdo mora em <em className="italic">cinco lugares</em>
                </>
              }
            >
              <div className="mt-8 grid gap-6 md:grid-cols-2">
                <p className={`${t.body3} m-0 text-comas-ink-soft`}>
                  A ideia fica no bloco de notas, o post num editor de imagem, a data numa planilha, a publicação no app do
                  Instagram e o site em outra ferramenta. Cada troca custa tempo e o visual da marca se perde no caminho.
                </p>
                <p className={`${t.body3} m-0 text-comas-ink-soft`}>
                  O Dot Comas junta essas etapas num espaço só da sua marca. A identidade que você define uma vez vale para o
                  post, para a agenda e para o site.
                </p>
              </div>
            </Section>
          </Reveal>

          {/* Benefícios */}
          <Reveal id="recursos">
            <Section
              n="02"
              label="Recursos"
              title={
                <>
                  O que muda na <em className="italic">sua semana</em>
                </>
              }
            >
              <ul className="m-0 mt-8 grid list-none gap-4 p-0 md:grid-cols-2">
                {BENEFITS.map((b) => (
                  <li key={b.title} className="rounded-2xl border border-comas-border bg-comas-surface p-6">
                    <h3 className={`${t.title2} m-0 text-comas-ink`}>{b.title}</h3>
                    <p className={`${t.body6} mt-2 mb-0 text-comas-ink-soft`}>{b.text}</p>
                  </li>
                ))}
              </ul>
            </Section>
          </Reveal>

          {/* Tagline */}
          <section aria-label="Resumo" className="py-12">
            <TaglineReveal
              lines={["Você escreve a ideia uma vez.", "O Comas transforma em post,", "agenda a publicação", "e leva para o _seu_ site."]}
            />
          </section>

          {/* Como funciona */}
          <Reveal id="como-funciona">
            <Section
              n="03"
              label="Como funciona"
              title={
                <>
                  Três passos, <em className="italic">da ideia</em> ao feed
                </>
              }
            >
              <ol className="m-0 mt-8 grid list-none gap-8 p-0 md:grid-cols-3">
                {STEPS.map((s) => (
                  <li key={s.n}>
                    <p className={`${t.heading2} m-0 text-comas-ink`}>{s.n}</p>
                    <h3 className={`${t.title2} mt-4 mb-0`}>{s.title}</h3>
                    <p className={`${t.body6} mt-2 mb-0 text-comas-ink-soft`}>{s.text}</p>
                  </li>
                ))}
              </ol>
            </Section>
          </Reveal>

          {/* Prova */}
          <Reveal>
            <Section
              n="04"
              label="Em uso"
              title={
                <>
                  Nasceu para o <em className="italic">Texto em Ciclo</em>
                </>
              }
            >
              <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                <p className={`${t.body3} m-0 max-w-[560px] text-comas-ink-soft`}>
                  O Dot Comas foi construído dentro de uma marca real de ensino de redação. Os posts desta página saíram do
                  estúdio, e o site da marca roda no próprio Comas.
                </p>
                <Link
                  href="/texto-em-ciclo"
                  className={`${t.buttonSm} inline-flex items-center gap-2 rounded-full border border-comas-ink px-4 py-2 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comas-ink`}
                >
                  Ver o site do Texto em Ciclo <span aria-hidden>→</span>
                </Link>
              </div>
            </Section>
          </Reveal>

          {/* FAQ */}
          <Reveal id="perguntas">
            <Section
              n="05"
              label="Perguntas"
              title={
                <>
                  Antes de <em className="italic">pedir</em> o seu espaço
                </>
              }
            >
              <div className="mt-8 flex flex-col">
                {FAQ.map((f) => (
                  <details key={f.q} className="group border-b border-comas-border py-4 first:border-t">
                    <summary
                      className={`${t.title2} flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comas-ink [&::-webkit-details-marker]:hidden`}
                    >
                      {f.q}
                      <span aria-hidden className="text-comas-ink-muted transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <p className={`${t.body3} mt-2 mb-0 max-w-[680px] text-comas-ink-soft`}>{f.a}</p>
                  </details>
                ))}
              </div>
            </Section>
          </Reveal>
        </div>

        {/* CTA final */}
        <Reveal className="bg-comas-ink text-comas-bg">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 py-24">
            <p className={`${t.caption3} m-0 inline-block bg-comas-bg px-2 py-1 text-comas-ink`}>Sem cadastro de cartão</p>
            <h2 className={`${t.heading2} m-0 max-w-[680px]`}>
              A gente abre o espaço <em className="italic">com você</em>
            </h2>
            <p className={`${t.body3} m-0 max-w-[560px] text-comas-bg/80`}>
              Conte sobre a sua marca. Montamos a identidade juntos e você sai da conversa com o estúdio pronto para o primeiro
              post.
            </p>
            <a
              href={PEDIR_ESPACO_HREF}
              className={`${primaryButton} !bg-comas-bg !text-comas-ink focus-visible:!outline-comas-bg`}
            >
              {PEDIR_ESPACO_LABEL} <span aria-hidden>→</span>
            </a>
          </div>
        </Reveal>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8">
        <p className={`${t.caption5} m-0 text-comas-ink-muted`}>© {new Date().getFullYear()} Dot Comas</p>
        <nav aria-label="Rodapé">
          <ul className="m-0 flex list-none gap-4 p-0">
            <li>
              <Link href="/admin/login" className={`${t.body6} rounded text-comas-ink-soft hover:opacity-70 focus-visible:outline-2 focus-visible:outline-comas-ink`}>
                Entrar
              </Link>
            </li>
            <li>
              <a href={PEDIR_ESPACO_HREF} className={`${t.body6} rounded text-comas-ink-soft hover:opacity-70 focus-visible:outline-2 focus-visible:outline-comas-ink`}>
                Contato
              </a>
            </li>
          </ul>
        </nav>
      </footer>
    </div>
  );
}
