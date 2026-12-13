/* eslint-disable @next/next/no-img-element -- small static post samples, already sized. */
import { INK, PALETTE } from "./styles";

/** Four point sparkle. */
export function Sparkle({ className = "", color = "#FFFFFF" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden focusable="false">
      <path d="M20 0C21.6 12 28 18.4 40 20C28 21.6 21.6 28 20 40C18.4 28 12 21.6 0 20C12 18.4 18.4 12 20 0Z" fill={color} />
    </svg>
  );
}

const RIBBON = [PALETTE.violet, PALETTE.lilac, PALETTE.pink, PALETTE.orange, PALETTE.butter];

/**
 * Striped ribbon that curls into a comma: the same path stroked five times, each band thinner than
 * the one before, so the colors read as parallel stripes.
 */
export function CommaRibbon({ className = "", d, height = 700 }: { className?: string; d: string; height?: number }) {
  return (
    <svg viewBox={`0 0 1200 ${height}`} className={`overflow-visible ${className}`} aria-hidden focusable="false">
      {RIBBON.map((c, i) => (
        <path key={c} d={d} fill="none" stroke={c} strokeWidth={150 - i * 28} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

export const HERO_RIBBON = "M-80 640 C 220 650 470 600 640 470 C 800 350 880 200 1000 150 C 1110 105 1190 170 1160 250 C 1130 330 1020 320 1010 250";
export const STEPS_RIBBON = "M-120 200 C 200 60 420 300 640 190 C 860 80 1000 40 1320 130";

type Pose = "wave" | "phone" | "cheer";

/**
 * "Vírgula", the Dot Comas mascot: an ink comma with big eyes and sneakers.
 * Poses change only the arms and what the hands hold.
 */
export function Mascot({ className = "", pose = "wave", shoe = PALETTE.pink }: { className?: string; pose?: Pose; shoe?: string }) {
  return (
    <svg viewBox="0 0 220 280" className={className} aria-hidden focusable="false">
      {/* tail */}
      <path d="M168 112 C 190 170 180 225 128 262 C 150 220 150 185 132 150 Z" fill={INK} />
      {/* legs */}
      <path d="M82 160 L76 236 M112 162 L114 238" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      {/* sneakers */}
      <g>
        <path d="M52 236 C 52 224 66 220 80 224 L 88 232 C 92 240 88 248 80 248 L 56 248 C 52 248 50 244 52 236 Z" fill={shoe} stroke={INK} strokeWidth="4" />
        <path d="M100 238 C 100 226 114 222 128 226 L 136 234 C 140 242 136 250 128 250 L 104 250 C 100 250 98 246 100 238 Z" fill={shoe} stroke={INK} strokeWidth="4" />
        <path d="M54 246 H 84 M102 248 H 132" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      </g>
      {/* arms */}
      {pose === "wave" ? (
        <>
          <path d="M40 108 C 22 92 14 70 20 48" stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="20" cy="42" r="11" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
          <path d="M166 116 C 182 132 188 148 184 166" stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="184" cy="170" r="11" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
        </>
      ) : pose === "phone" ? (
        <>
          <path d="M40 112 C 26 130 30 150 52 158" stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="56" cy="158" r="11" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
          <path d="M166 104 C 186 96 196 80 194 62" stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none" />
          <rect x="176" y="14" width="38" height="58" rx="8" fill={PALETTE.cream} stroke={INK} strokeWidth="4" />
          <rect x="182" y="22" width="26" height="30" rx="3" fill={PALETTE.pink} />
          <circle cx="194" cy="66" r="11" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
        </>
      ) : (
        <>
          <path d="M40 104 C 22 86 18 62 26 40" stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="26" cy="34" r="11" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
          <path d="M164 100 C 184 82 190 60 184 38" stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="184" cy="32" r="11" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
        </>
      )}
      {/* head */}
      <circle cx="102" cy="96" r="72" fill={INK} />
      <ellipse cx="80" cy="86" rx="15" ry="19" fill="#FFFFFF" />
      <ellipse cx="122" cy="86" rx="15" ry="19" fill="#FFFFFF" />
      <circle cx="84" cy="90" r="8" fill={INK} />
      <circle cx="126" cy="90" r="8" fill={INK} />
      <circle cx="87" cy="86" r="3" fill="#FFFFFF" />
      <circle cx="129" cy="86" r="3" fill="#FFFFFF" />
      <ellipse cx="62" cy="118" rx="10" ry="6" fill={PALETTE.pink} opacity="0.9" />
      <ellipse cx="142" cy="118" rx="10" ry="6" fill={PALETTE.pink} opacity="0.9" />
      <path d="M88 118 Q 102 134 116 118" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Phone frame with a chat between the creator and the studio's AI. */
export function ChatPhone({ className = "" }: { className?: string }) {
  return (
    <div className={`w-[260px] rounded-[40px] border-[3px] border-[#190701] bg-[#FFF8EC] p-2 shadow-[0_8px_0_#190701] ${className}`}>
      <div className="overflow-hidden rounded-[32px] bg-white">
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <span className="font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#190701]">9:41</span>
          <span className="h-4 w-16 rounded-full bg-[#190701]" />
          <span className="font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#190701]">5G</span>
        </div>
        <div className="flex items-center gap-2 border-b border-[#EFE6DA] px-4 pb-3">
          <span className="grid size-8 place-items-center rounded-full bg-[#7C5CFF] font-[family-name:var(--font-dm-sans)] text-xs font-bold text-white">IA</span>
          <div className="font-[family-name:var(--font-dm-sans)]">
            <p className="m-0 text-sm font-semibold text-[#190701]">Criar com IA</p>
            <p className="m-0 text-xs text-[#6E635C]">Estilo Colagem · sua voz</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 px-3 py-4 font-[family-name:var(--font-dm-sans)] text-xs">
          <p className="m-0 ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-[#190701] px-3 py-2 text-white">
            Ideia: 3 erros de crase que derrubam a nota
          </p>
          <p className="m-0 max-w-[85%] rounded-2xl rounded-bl-sm bg-[#F3ECFF] px-3 py-2 text-[#190701]">
            Fiz um carrossel de 5 slides com a sua paleta. Quer agendar para quinta?
          </p>
          <div className="flex max-w-[85%] gap-1 rounded-2xl rounded-bl-sm bg-[#F3ECFF] p-2">
            <img src="/comas/post-dica.webp" alt="" width={319} height={400} className="w-1/3 rounded-md" />
            <img src="/comas/post-passo.webp" alt="" width={319} height={400} className="w-1/3 rounded-md" />
            <img src="/comas/post-mito.webp" alt="" width={319} height={400} className="w-1/3 rounded-md" />
          </div>
          <p className="m-0 ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-[#190701] px-3 py-2 text-white">Agenda quinta às 19h</p>
          <p className="m-0 flex max-w-[85%] items-center gap-2 rounded-2xl rounded-bl-sm bg-[#E6F7EE] px-3 py-2 text-[#15805C]">
            <span className="size-2 rounded-full bg-[#15805C]" /> Agendado no Instagram · qui, 19h
          </p>
        </div>
      </div>
    </div>
  );
}

/** Brand identity card: palette, type and the AI persona. */
export function IdentityCard({ className = "" }: { className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-0 m-auto size-[300px] rounded-full bg-[repeating-radial-gradient(circle,#FF9A5A_0_18px,#FFD84D_18px_36px,#FF6FB5_36px_54px)] opacity-80 md:size-[340px]" />
      <div className="relative mx-auto w-[280px] -rotate-3 rounded-3xl border-[3px] border-[#190701] bg-white p-5 shadow-[0_6px_0_#190701] font-[family-name:var(--font-dm-sans)]">
        <p className="m-0 text-xs font-bold tracking-widest text-[#6E635C] uppercase">Identidade</p>
        <div className="mt-3 flex gap-2">
          {[PALETTE.violet, PALETTE.pink, PALETTE.butter, INK].map((c) => (
            <span key={c} className="size-8 rounded-full border-2 border-[#190701]" style={{ background: c }} />
          ))}
        </div>
        <p className="mt-4 mb-0 font-[family-name:var(--font-landing-display)] text-3xl font-extrabold text-[#190701] [font-variation-settings:'SOFT'_100,'WONK'_1]">
          Aa
        </p>
        <p className="mt-3 mb-0 rounded-xl bg-[#F3ECFF] p-3 text-sm text-[#190701]">
          “Falo com vestibulandos, direto e sem jargão. Uso exemplos de prova.”
        </p>
      </div>
    </div>
  );
}

/** Three post samples fanned over a striped sticker. */
export function PostFan({ className = "" }: { className?: string }) {
  const posts = ["/comas/post-noite.webp", "/comas/post-dica.webp", "/comas/post-mito.webp"];
  const tilt = ["-rotate-12 -translate-x-24", "z-10 -translate-y-3", "rotate-12 translate-x-24"];
  return (
    <div className={`relative grid h-[340px] place-items-center ${className}`}>
      <div className="absolute size-[300px] rounded-full bg-[repeating-radial-gradient(circle,#7C5CFF_0_20px,#C9A7FF_20px_40px)] md:size-[340px]" />
      {posts.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          width={319}
          height={400}
          loading="lazy"
          className={`absolute w-[150px] rounded-lg border-[3px] border-[#190701] shadow-[0_6px_0_#190701] ${tilt[i]}`}
        />
      ))}
    </div>
  );
}

/** A week of the calendar with scheduled posts. */
export function CalendarCard({ className = "" }: { className?: string }) {
  const days = [
    { d: "seg", n: "14", post: null },
    { d: "ter", n: "15", post: PALETTE.pink },
    { d: "qua", n: "16", post: null },
    { d: "qui", n: "17", post: PALETTE.butter },
    { d: "sex", n: "18", post: PALETTE.violet },
  ];
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-0 m-auto h-[220px] w-[340px] rotate-6 rounded-[48px] bg-[#7FDDB0]" />
      <div className="relative mx-auto w-[300px] rounded-3xl border-[3px] border-[#190701] bg-white p-4 shadow-[0_6px_0_#190701] font-[family-name:var(--font-dm-sans)]">
        <p className="m-0 text-sm font-semibold text-[#190701]">Próximos 7 dias</p>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {days.map((day) => (
            <div key={day.n} className="flex flex-col items-center gap-1 rounded-xl bg-[#FBF6EE] py-2">
              <span className="text-xs text-[#6E635C]">{day.d}</span>
              <span className="text-sm font-semibold text-[#190701]">{day.n}</span>
              <span
                className="h-10 w-8 rounded-md border-2"
                style={day.post ? { background: day.post, borderColor: INK } : { borderColor: "#E6DCCF", borderStyle: "dashed" }}
              />
            </div>
          ))}
        </div>
        <p className="mt-3 mb-0 flex items-center gap-2 rounded-xl bg-[#E6F7EE] px-3 py-2 text-xs font-semibold text-[#15805C]">
          <span className="size-2 rounded-full bg-[#15805C]" /> 3 posts agendados no Instagram
        </p>
      </div>
    </div>
  );
}

/** Mini browser showing a creator's site. */
export function SiteCard({ className = "" }: { className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-0 m-auto size-[300px] -rotate-6 rounded-[56px] bg-[#FF9A5A] md:size-[330px]" />
      <div className="relative mx-auto w-[300px] rotate-2 overflow-hidden rounded-2xl border-[3px] border-[#190701] bg-[#F7F5F3] shadow-[0_6px_0_#190701] font-[family-name:var(--font-dm-sans)]">
        <div className="flex items-center gap-1 border-b-[3px] border-[#190701] bg-white px-3 py-2">
          <span className="size-2 rounded-full bg-[#FF6FB5]" />
          <span className="size-2 rounded-full bg-[#FFD84D]" />
          <span className="size-2 rounded-full bg-[#7FDDB0]" />
          <span className="ml-2 rounded-full bg-[#F3ECFF] px-2 py-0.5 text-xs text-[#6E635C]">seudominio.com.br</span>
        </div>
        <div className="p-4">
          <p className="m-0 bg-[#190701] px-1 text-xs font-bold tracking-widest text-white uppercase inline-block">Turma de 2027</p>
          <p className="mt-2 mb-0 font-[family-name:var(--font-studio-serif)] text-2xl text-[#190701]">
            Redação que <em>convence</em> a banca
          </p>
          <div className="mt-3 flex gap-2">
            <span className="rounded-full bg-[#190701] px-3 py-1 text-xs font-semibold text-white">Quero entrar</span>
            <span className="rounded-full border border-[#190701] px-3 py-1 text-xs font-semibold text-[#190701]">Links</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1">
            {["/comas/post-dica.webp", "/comas/post-passo.webp", "/comas/post-noite.webp"].map((src) => (
              <img key={src} src={src} alt="" width={319} height={400} loading="lazy" className="rounded" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
