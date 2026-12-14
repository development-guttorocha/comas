/**
 * Product mockups for the landing, drawn in HTML so they stay sharp and on palette. The creator shown
 * (Marina, a cooking profile) is a fictional sample for the product UI, not a customer.
 */
import type { ReactNode } from "react";

const sans = "font-[family-name:var(--font-dm-sans)]";
const serif = "font-[family-name:var(--font-studio-serif)]";

type PostVariant = "ink" | "cream" | "clay" | "sand" | "paper";

const POST_STYLE: Record<PostVariant, { bg: string; fg: string; chip: string }> = {
  ink: { bg: "#190701", fg: "#F1EFE8", chip: "#B4532A" },
  cream: { bg: "#F1EFE8", fg: "#190701", chip: "#190701" },
  clay: { bg: "#B4532A", fg: "#FFF7F0", chip: "#190701" },
  sand: { bg: "#E6DED1", fg: "#190701", chip: "#B4532A" },
  paper: { bg: "#FFFFFF", fg: "#190701", chip: "#B4532A" },
};

/** A 4:5 post thumbnail with a kicker, a headline and a page counter. */
export function MiniPost({
  variant,
  kicker,
  title,
  className = "",
  size = "sm",
}: {
  variant: PostVariant;
  kicker: string;
  title: string;
  className?: string;
  size?: "xs" | "sm" | "md";
}) {
  const s = POST_STYLE[variant];
  const text = size === "md" ? "text-2xl" : size === "sm" ? "text-base" : "text-xs";
  const pad = size === "md" ? "p-5" : size === "sm" ? "p-3" : "p-2";
  return (
    <div
      className={`flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-lg ring-1 ring-black/5 ${pad} ${className}`}
      style={{ background: s.bg, color: s.fg }}
      aria-hidden
    >
      <span className={`${sans} w-fit rounded-sm px-1 text-[8px] font-bold tracking-widest uppercase`} style={{ background: s.chip, color: s.bg === "#190701" ? "#F1EFE8" : "#FFFFFF" }}>
        {kicker}
      </span>
      <span className={`${serif} ${text} leading-tight`}>{title}</span>
      <span className={`${sans} flex justify-between text-[8px] opacity-70`}>
        <span>@marina.cozinha</span>
        <span>01/05</span>
      </span>
    </div>
  );
}

function Chip({ children, tone = "good", className = "" }: { children: ReactNode; tone?: "good" | "accent" | "ink"; className?: string }) {
  const tones = {
    good: "bg-[#E4F2EA] text-[#1F7A55]",
    accent: "bg-[#F3E2D6] text-[#8A3B1A]",
    ink: "bg-[#190701] text-[#F1EFE8]",
  };
  return (
    <span className={`${sans} inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${tones[tone]} ${className}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

/** Floating notification card used around the hero mockup. */
export function FloatCard({ title, detail, className = "", tone = "good" }: { title: string; detail: string; className?: string; tone?: "good" | "accent" }) {
  return (
    <div className={`${sans} flex items-center gap-3 rounded-2xl bg-white p-3 pr-4 shadow-[0_16px_40px_-16px_rgba(25,7,1,0.35)] ring-1 ring-black/5 ${className}`}>
      <span className={`grid size-9 shrink-0 place-items-center rounded-full ${tone === "good" ? "bg-[#E4F2EA] text-[#1F7A55]" : "bg-[#F3E2D6] text-[#B4532A]"}`} aria-hidden>
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {tone === "good" ? <path d="M3 8.5 6.5 12 13 4.5" /> : <path d="M8 2v4M8 10v4M2 8h4M10 8h4" />}
        </svg>
      </span>
      <span>
        <span className="block text-sm font-semibold text-[#190701]">{title}</span>
        <span className="block text-xs text-[#7A6E66]">{detail}</span>
      </span>
    </div>
  );
}

const NAV = ["Início", "Meus posts", "Modelos", "Calendário", "Biblioteca", "Site", "Identidade"];

/** The Dot Comas workspace as a desktop app window: sidebar, idea box, week and recent posts. */
export function AppWindow({ className = "" }: { className?: string }) {
  const week = [
    { d: "seg", n: "14", post: null },
    { d: "ter", n: "15", post: { v: "ink" as const, k: "Receita", t: "5 jantares em 15 min" } },
    { d: "qua", n: "16", post: null },
    { d: "qui", n: "17", post: { v: "clay" as const, k: "Dica", t: "O erro do arroz empapado" } },
    { d: "sex", n: "18", post: { v: "cream" as const, k: "Lista", t: "Compras da semana" } },
  ];
  return (
    <div className={`${sans} overflow-hidden rounded-2xl bg-white text-[#190701] shadow-[0_40px_80px_-32px_rgba(25,7,1,0.45)] ring-1 ring-black/10 ${className}`} aria-hidden>
      <div className="flex items-center gap-2 border-b border-[#EDE8E0] bg-[#FAF9F6] px-4 py-3">
        <span className="size-3 rounded-full bg-[#E2DCD2]" />
        <span className="size-3 rounded-full bg-[#E2DCD2]" />
        <span className="size-3 rounded-full bg-[#E2DCD2]" />
        <span className="mx-auto rounded-md bg-white px-4 py-1 text-xs text-[#7A6E66] ring-1 ring-black/5">dotcomas.app/inicio</span>
      </div>
      <div className="grid grid-cols-[180px_1fr] max-md:grid-cols-1">
        <aside className="border-r border-[#EDE8E0] bg-[#FAF9F6] p-4 max-md:hidden">
          <p className="m-0 mb-4 flex items-center gap-2 text-sm font-semibold">
            <span className="grid size-6 place-items-center rounded-md bg-[#190701] text-[10px] text-[#F1EFE8]">M</span> Marina Lopes
          </p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
            {NAV.map((n, i) => (
              <li key={n} className={`rounded-lg px-3 py-2 ${i === 0 ? "bg-white font-semibold shadow-sm ring-1 ring-black/5" : "text-[#7A6E66]"}`}>
                {n}
              </li>
            ))}
          </ul>
        </aside>
        <div className="p-6">
          <p className="m-0 text-2xl font-semibold tracking-tight">Boa tarde, Marina</p>
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#F7F6F2] p-2 ring-1 ring-black/5">
            <span className="flex-1 rounded-lg bg-white px-3 py-2 text-sm text-[#7A6E66] ring-1 ring-black/5">Ideia: o que fazer com sobra de arroz</span>
            <span className="rounded-lg bg-[#190701] px-3 py-2 text-sm font-semibold text-[#F1EFE8]">Criar com IA</span>
          </div>
          <div className="mt-6 flex items-center justify-between">
            <p className="m-0 text-sm font-semibold">Próximos dias</p>
            <Chip>3 agendados no Instagram</Chip>
          </div>
          <div className="mt-3 grid grid-cols-5 gap-3">
            {week.map((day) => (
              <div key={day.n} className="rounded-xl bg-[#F7F6F2] p-2 ring-1 ring-black/5">
                <p className="m-0 flex justify-between text-xs text-[#7A6E66]">
                  <span>{day.d}</span>
                  <span className="font-semibold text-[#190701]">{day.n}</span>
                </p>
                {day.post ? (
                  <MiniPost variant={day.post.v} kicker={day.post.k} title={day.post.t} size="xs" className="mt-2" />
                ) : (
                  <div className="mt-2 grid aspect-[4/5] place-items-center rounded-lg border border-dashed border-[#D5CDC2] text-xs text-[#A69B92]">livre</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Phone with the AI chat turning an idea into a scheduled carousel. */
export function ChatPhone({ className = "" }: { className?: string }) {
  return (
    <div className={`${sans} w-[248px] rounded-[40px] bg-[#190701] p-2 shadow-[0_40px_80px_-30px_rgba(25,7,1,0.55)] ${className}`} aria-hidden>
      <div className="overflow-hidden rounded-[32px] bg-white">
        <div className="flex items-center justify-between px-5 pt-3 pb-2 text-[10px] font-semibold">
          <span>9:41</span>
          <span className="h-4 w-16 rounded-full bg-[#190701]" />
          <span>5G</span>
        </div>
        <div className="flex items-center gap-2 border-b border-[#EDE8E0] px-4 pb-3">
          <span className="grid size-7 place-items-center rounded-full bg-[#B4532A] text-[10px] font-bold text-white">IA</span>
          <p className="m-0 text-xs font-semibold">Criar com IA</p>
        </div>
        <div className="flex flex-col gap-2 px-3 py-3 text-[11px] leading-snug">
          <p className="m-0 ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-[#190701] px-3 py-2 text-[#F1EFE8]">Carrossel: 5 jantares em 15 minutos</p>
          <p className="m-0 max-w-[85%] rounded-2xl rounded-bl-sm bg-[#F7F6F2] px-3 py-2">Pronto, com a sua paleta e o seu jeito de falar. Agendo para terça?</p>
          <div className="grid max-w-[85%] grid-cols-3 gap-1 rounded-2xl rounded-bl-sm bg-[#F7F6F2] p-2">
            <MiniPost variant="ink" kicker="Receita" title="5 jantares" size="xs" />
            <MiniPost variant="cream" kicker="01" title="Omelete de forno" size="xs" />
            <MiniPost variant="clay" kicker="02" title="Arroz de panela" size="xs" />
          </div>
          <p className="m-0 ml-auto rounded-2xl rounded-br-sm bg-[#190701] px-3 py-2 text-[#F1EFE8]">Pode, às 19h</p>
          <Chip className="w-fit">Agendado · ter, 19h</Chip>
        </div>
      </div>
    </div>
  );
}

/** Brand kit: palette, fonts and persona. */
export function BrandKit({ className = "" }: { className?: string }) {
  return (
    <div className={`${sans} rounded-2xl bg-white p-6 text-[#190701] shadow-[0_24px_60px_-30px_rgba(25,7,1,0.4)] ring-1 ring-black/5 ${className}`} aria-hidden>
      <p className="m-0 text-sm font-semibold">Identidade</p>
      <div className="mt-4 flex gap-2">
        {["#190701", "#B4532A", "#E6DED1", "#F1EFE8"].map((c) => (
          <span key={c} className="h-10 flex-1 rounded-lg ring-1 ring-black/10" style={{ background: c }} />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg bg-[#F7F6F2] p-3">
          <p className={`${serif} m-0 text-2xl`}>Aa</p>
          <p className="m-0 text-xs text-[#7A6E66]">Títulos</p>
        </div>
        <div className="rounded-lg bg-[#F7F6F2] p-3">
          <p className="m-0 text-2xl font-semibold">Aa</p>
          <p className="m-0 text-xs text-[#7A6E66]">Texto</p>
        </div>
      </div>
      <p className="mt-4 mb-0 rounded-lg bg-[#F3E2D6] p-3 text-sm text-[#5A2A12]">
        Persona: “Falo como amiga que cozinha bem. Receitas rápidas, sem frescura, com o que tem na geladeira.”
      </p>
    </div>
  );
}

/** Style library: the same post rendered in different visual families. */
export function StyleGrid({ className = "" }: { className?: string }) {
  const items: Array<{ v: PostVariant; k: string; name: string }> = [
    { v: "ink", k: "Pôster", name: "Pôster" },
    { v: "cream", k: "Colagem", name: "Colagem" },
    { v: "clay", k: "Zine", name: "Zine" },
    { v: "sand", k: "Numerada", name: "Numerada" },
    { v: "paper", k: "Máquina", name: "Máquina de escrever" },
    { v: "ink", k: "Duotone", name: "Duotone" },
  ];
  return (
    <div className={`grid grid-cols-3 gap-3 ${className}`} aria-hidden>
      {items.map((it) => (
        <div key={it.name}>
          <MiniPost variant={it.v} kicker={it.k} title="5 jantares em 15 minutos" />
          <p className={`${sans} mt-2 mb-0 text-xs font-medium text-[#7A6E66]`}>{it.name}</p>
        </div>
      ))}
    </div>
  );
}

/** Month view with scheduled posts and the publishing status. */
export function CalendarMock({ className = "" }: { className?: string }) {
  const days = Array.from({ length: 14 }, (_, i) => i + 7);
  const posts: Record<number, PostVariant> = { 8: "ink", 10: "clay", 13: "cream", 15: "ink", 17: "sand", 19: "clay" };
  return (
    <div className={`${sans} rounded-2xl bg-white p-5 text-[#190701] shadow-[0_24px_60px_-30px_rgba(25,7,1,0.4)] ring-1 ring-black/5 ${className}`} aria-hidden>
      <div className="flex items-center justify-between">
        <p className="m-0 text-sm font-semibold">Dezembro</p>
        <span className="rounded-full bg-[#F7F6F2] px-3 py-1 text-xs text-[#7A6E66]">Sincronizado com Google Calendar</span>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-2">
        {days.map((d) => (
          <div key={d} className="rounded-lg bg-[#F7F6F2] p-1.5">
            <p className="m-0 text-[10px] text-[#7A6E66]">{d}</p>
            {posts[d] ? <MiniPost variant={posts[d]} kicker="•" title="" size="xs" className="mt-1 !p-1" /> : <div className="mt-1 aspect-[4/5]" />}
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Chip>Publicado no Instagram</Chip>
        <Chip tone="accent">2 rascunhos sem data</Chip>
      </div>
    </div>
  );
}

/** A creator's own site on a phone: bio, links and latest posts. */
export function SitePhone({ className = "" }: { className?: string }) {
  return (
    <div className={`${sans} w-[248px] rounded-[40px] bg-[#190701] p-2 shadow-[0_40px_80px_-30px_rgba(25,7,1,0.55)] ${className}`} aria-hidden>
      <div className="overflow-hidden rounded-[32px] bg-[#F7F6F2] px-4 pt-8 pb-5 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#B4532A] text-lg font-semibold text-white">M</span>
        <p className="mt-2 mb-0 text-sm font-semibold">Marina Lopes</p>
        <p className="m-0 text-[11px] text-[#7A6E66]">Receitas rápidas para a semana</p>
        <div className="mt-4 flex flex-col gap-2 text-xs font-semibold">
          <span className="rounded-full bg-[#190701] py-2 text-[#F1EFE8]">Meu ebook de marmitas</span>
          <span className="rounded-full bg-white py-2 ring-1 ring-black/10">Lista de compras grátis</span>
          <span className="rounded-full bg-white py-2 ring-1 ring-black/10">Parcerias</span>
        </div>
        <p className="mt-4 mb-2 text-left text-[11px] font-semibold">Últimos posts</p>
        <div className="grid grid-cols-3 gap-1">
          <MiniPost variant="ink" kicker="Receita" title="5 jantares" size="xs" />
          <MiniPost variant="clay" kicker="Dica" title="Arroz soltinho" size="xs" />
          <MiniPost variant="cream" kicker="Lista" title="Compras" size="xs" />
        </div>
      </div>
    </div>
  );
}
