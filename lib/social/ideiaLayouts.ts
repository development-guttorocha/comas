import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { isPair, rowsOf } from "./ensaioLayouts";
import { lineMetrics } from "./fontMetrics";
import { ideaById, ideaLook, ideaUrls, isIdeaScene } from "./ideias";
import { headOf } from "./mesaLayouts";
import { M, copy, field, headLines, inRow, inkSpan, inkWidth, invite, isCta, isStory, rect, sign, support, type HeadOpts } from "./recorte";

/**
 * Ideia em Cena: uma frase com tensão e a cena que prova a frase. Título alinhado à margem, todo do mesmo
 * corpo, e a cena com o resto da página. A cena nunca passa por baixo do texto: ela ocupa o que sobra.
 */

const FALLBACK = ideaUrls(ideaLook(ideaById("escada")).photos)[0]!;
export const sceneOf = (c: SlideContent) => c.image || ideaUrls(c.photos)[0] || FALLBACK;

/** Cena recortada do fundo (ou a foto da pessoa, dentro da margem). */
export function stage(c: SlideContent, box: Frame, o: Partial<CanvasImageEl> = {}): CanvasImageEl {
  const src = sceneOf(c);
  if (isIdeaScene(src)) return imageEl("image", src, box, { fit: "contain", focusY: 100, ...o });
  const x = Math.max(box.x, M);
  return imageEl("image", src, { ...box, x, w: Math.min(box.x + box.w, 1080 - M) - x }, { radius: 10 });
}

const LEFT: HeadOpts = { align: "left", ratio: 1, leading: 0.03, max: 142, lines: 5, color: "contrast", accent: "contrast" };
const WEAK = /^(a|o|e|é|as|os|um|uma|de|da|do|em|no|na|nos|nas|com|por|que|sem|se|para|sua|seu)$/i;

/** Todas as formas de partir as palavras em até `max` linhas. */
function splits(words: string[], max: number): string[][] {
  if (max === 1 || words.length === 1) return [[words.join(" ")]];
  const out = [[words.join(" ")]];
  for (let i = 1; i < words.length; i++) for (const rest of splits(words.slice(i), max - 1)) out.push([words.slice(0, i).join(" "), ...rest]);
  return out;
}

/**
 * Manchete com a mesma entrelinha em todas as linhas. A quebra é a que deixa a letra maior sem partir a
 * frase em lugar ruim: preposição solta no fim da linha ou começo de frase pendurado depois do ponto.
 */
export function title(c: SlideContent, box: Frame, o: HeadOpts = {}): { lines: CanvasTextEl[]; end: number } {
  const opts = { ...LEFT, ...o };
  // A manchete comum dá as vozes da combinação de fontes; quebra, corpo e posição são daqui.
  const proto = headLines(c, { ...box, x: box.x - 4 }, opts).lines;
  const words = headOf(c).split(/\s+/).filter(Boolean);
  const voice = (i: number, n: number) => (n > 1 && i === 1 ? proto[1] ?? proto[0]! : proto[0]!);
  const metric = (l: CanvasTextEl) => lineMetrics(l.webFont, l.weight, Boolean(l.italic));
  const m = metric(proto[0]!);
  const upper = Boolean(proto[0]!.upper);
  const drop = upper ? 0 : m.drop;
  const ratio = opts.ratio ?? 1;
  let best: { score: number; parts: string[]; sizes: number[]; step: number } | null = null;
  for (const parts of splits(words, words.length > 14 ? 4 : opts.lines ?? 5)) {
    const n = parts.length;
    const accents = parts.slice(1).some(t => (upper ? /[áàâãéêíóôõú]/i : /[ÁÀÂÃÉÊÍÓÔÕÚ]/).test(t));
    // Distância entre as bases: maiúscula, descida (só em caixa baixa), acento e um respiro.
    const step = m.cap + (upper ? 0.04 : drop * 0.92) + (accents ? 0.17 : 0) + 0.07;
    const wide = parts.map((text, i) => Math.min(opts.max!, (box.w - 8) / (inkWidth({ ...voice(i, n), text, size: 100 }) / 100)));
    const least = Math.min(...wide);
    const raw = wide.map(w => Math.min(w, least * ratio));
    const tall = m.cap * raw[0]! + raw.slice(1).reduce((y, z) => y + z * step, 0) + drop * raw.at(-1)!;
    const k = Math.min(1, box.h / tall);
    const sizes = raw.map(z => Math.max(24, Math.floor(z * k)));
    let score = Math.min(...sizes) + (ratio > 1 ? Math.max(...sizes) * 0.4 : 0);
    parts.forEach((t, i) => {
      const w = t.split(" ");
      if (i < n - 1 && WEAK.test(w.at(-1)!)) score *= 0.8;
      if (/[.?!] \S+$/.test(t)) score *= 0.78;
      else if (/[.?!] /.test(t)) score *= 0.93;
      if (/, /.test(t)) score *= 0.8;
      if (w.length === 1 && !/[.?!,]$/.test(t)) score *= 0.86;
    });
    // No empate, menos linhas.
    score *= (n > 4 ? 0.95 : 1) - n * 0.012;
    if (!best || score > best.score) best = { score, parts, sizes, step };
  }
  const { parts, sizes, step } = best!;
  let base = box.y;
  const lines = parts.map((text, i): CanvasTextEl => {
    const l = voice(i, parts.length);
    const f = metric(l);
    const size = sizes[i]!;
    const h = Math.ceil(size * (l.lineHeight ?? 1.1));
    base += size * (i ? step : m.cap);
    return { ...l, id: `${l.id}-${i}`, text, part: i, size, h, x: box.x - 4, w: box.w + 4, y: Math.round(base - h / 2 - ((f.asc - f.desc) / 2) * size), rotation: 0 };
  });
  return { lines, end: Math.round(base + drop * sizes.at(-1)!) };
}

/** Título, apoio e convite empilhados a partir do alto. Devolve onde a tinta termina. */
export function block(c: SlideContent, box: Frame, o: HeadOpts & { size?: number } = {}) {
  const { size = 40, ...head } = o;
  const t = title(c, box, head);
  const els: CanvasElement[] = [...t.lines];
  let end = t.end;
  const s = support(c, { x: box.x, y: end + 38, w: Math.min(box.w, 760), h: 230 }, { size, weight: 400, lineHeight: 1.34 });
  if (s) { els.push(s); end = s.y + s.h; }
  if (isCta(c)) { els.push(...invite(c, { x: box.x, y: end + 34, w: 620, h: 96 }, { align: "left" })); end += 130; }
  return { els, end };
}
/** Onde a cena pode chegar: acima da assinatura. */
export const floor = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 330 : 150);

function under(c: SlideContent, ctx: LayoutCtx, background: CanvasColor, o: HeadOpts = {}) {
  const f = field(ctx);
  const b = block(c, { x: f.x, y: f.y, w: f.w, h: f.h * (isStory(ctx) ? 0.36 : 0.42) }, o);
  const y = b.end + 34;
  return { texture: "none" as const, background, elements: [stage(c, { x: 40, y, w: ctx.W - 80, h: floor(ctx) - y }), ...b.els, ...sign(ctx)] };
}

/** Uma linha de texto por faixa de tinta. */
const TINTA = [
  "Tudo aqui parece importante. Cada linha pede",
  "atenção, cada palavra quer ser lembrada e",
  "nenhuma aceita ficar de fora. O olho passa,",
  "a mão acompanha e a página ganha cor até a",
  "margem. No fim, sobra a sensação de ter feito",
  "muito e a dúvida sobre o que ficou. Se tudo",
  "está marcado, nada está. O destaque só existe",
  "quando o resto da página fica em silêncio.",
];

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function ideiaLayouts(): LayoutDef[] {
  return [
    {
      id: "ide-palco", family: "ideia", label: "Palco", hint: "Frase no alto e a cena embaixo, sobre a cor forte da história", kinds: ["cover", "step", "cta", "quote", "image"],
      build: (c, ctx) => under(c, ctx, "accent"),
    },
    {
      id: "ide-claro", family: "ideia", label: "Fundo claro", hint: "Frase no alto e a cena embaixo, em fundo claro", kinds: ["step", "cover", "quote", "image", "cta"],
      build: (c, ctx) => under(c, ctx, "background", { max: 124 }),
    },
    {
      id: "ide-pe", family: "ideia", label: "Cena no alto", hint: "A cena primeiro e a frase no pé da página", kinds: ["step", "cover", "quote", "image", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const probe = block(c, { x: f.x, y: 0, w: f.w, h: f.h * 0.38 }, { max: 124 });
        const dy = f.bottom - 14 - probe.end;
        const top = isStory(ctx) ? 230 : 84;
        const first = inkSpan(probe.els[0] as Parameters<typeof inkSpan>[0]).top + dy;
        return { texture: "none", background: "background", elements: [stage(c, { x: 40, y: top, w: ctx.W - 80, h: first - 60 - top }), ...probe.els.map(e => ({ ...e, y: Math.round(e.y + dy) })), ...sign(ctx)] };
      },
    },
    {
      id: "ide-cheio", family: "ideia", label: "Frase cheia", hint: "Cada linha da frase enche a página, com a cena no espaço que sobra", kinds: ["quote", "cover", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = block(c, { x: f.x, y: f.y, w: f.w, h: f.h * 0.5 }, { ratio: 1.5, max: 230, lines: 4 });
        const y = b.end + 26;
        return { texture: "none", background: "accent", elements: [stage(c, { x: 40, y, w: ctx.W - 80, h: floor(ctx) - y }), ...b.els, ...sign(ctx)] };
      },
    },
    {
      id: "ide-tinta", family: "ideia", label: "Página pintada", hint: "Texto inteiro marcado de caneta e a frase no único espaço limpo", kinds: ["cover", "quote", "step", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = block(c, { x: f.x, y: 0, w: f.w, h: f.h * 0.56 }, { max: 168 });
        const line = 84;
        const rows = Math.ceil((b.end + 130) / line);
        const from = Math.max(2, Math.round((ctx.H / line - rows) / 2));
        const top = from * line;
        const dy = top + (rows * line - b.end) / 2 - 6;
        const ink = { size: 42, weight: 400, lineHeight: 1.3, color: "#4A4A32" as CanvasColor };
        const page = (y: number, n: number): CanvasElement[] => [
          ...Array.from({ length: n }, (_, i) => rect({ x: i % 3 === 1 ? 44 : 30, y: y + i * line + 8, w: ctx.W - (i % 4 === 2 ? 96 : 66), h: line - 14 }, "accent", { radius: 4 })),
          ...Array.from({ length: n }, (_, i) => textEl("decor", TINTA[(i + (y ? 5 : 0)) % TINTA.length]!, { x: 60, y: y + i * line + 13, w: ctx.W - 90, h: 56 }, ink)),
        ];
        const after = top + rows * line;
        return { texture: "none", background: "surface", elements: [...page(0, from), ...page(after, Math.ceil((ctx.H - after) / line)), ...b.els.map(e => ({ ...e, y: Math.round(e.y + dy) }))] };
      },
    },
    {
      id: "ide-lista", family: "ideia", label: "Lista", hint: "Itens numerados com espaço, um fio entre eles", kinds: ["checklist", "free", "before_after"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 5);
        const t = title(c, { x: f.x, y: f.y, w: f.w, h: f.h * 0.3 }, { max: 118, lines: 3 });
        const els: CanvasElement[] = [...t.lines];
        const note = c.note && !isPair(c) ? copy(c, "note", c.note, { x: f.x, y: f.bottom - 58, w: f.w, h: 60 }, { size: 34, weight: 400 }) : null;
        const top = t.end + 64;
        const row = Math.min(isStory(ctx) ? 200 : 176, (f.bottom - (note ? 96 : 0) - top) / Math.max(1, rows.length));
        rows.forEach((r, i) => {
          const y = top + i * row;
          const x = f.x + (r.label ? 230 : 104);
          els.push(shapeEl("decor", "line", { x: f.x, y, w: f.w, h: 3 }, "contrast", { opacity: 0.85 }));
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: f.x, y: y + row / 2 - 28, w: 216, h: 56 }, { size: 32, weight: 600, lineHeight: 1.3 }));
          else els.push(textEl("decor", String(i + 1), { x: f.x, y: y + row / 2 - 30, w: 80, h: 60 }, { size: 44, weight: 600, lineHeight: 1.3 }));
          els.push(inRow(copy(c, r.role, r.text, { x, y: 0, w: f.x + f.w - x, h: row - 14 }, { part: r.part, size: 44, weight: 500, lineHeight: 1.2 }), y, row));
        });
        if (note) els.push(note);
        return { texture: "none", background: "accent", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "ide-virada", family: "ideia", label: "Antes e depois", hint: "A mesma cena em dois estados, um em cada metade", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 2);
        const states = ideaUrls(c.photos);
        const from = sceneOf(c);
        const pair = [from, [...states].reverse().find(s => s !== from) ?? from];
        const t = title(c, { x: f.x, y: f.y, w: f.w, h: 130 }, { max: 104, lines: 2 });
        const start = t.end + 48;
        const end = isStory(ctx) ? ctx.H - 300 : ctx.H - 136;
        const h = (end - start) / 2;
        const els: CanvasElement[] = [...t.lines];
        rows.forEach((r, i) => {
          const y = start + i * h;
          // Duas faixas; na de baixo a cor muda e o objeto também.
          els.push(rect({ x: 0, y, w: ctx.W, h }, i ? "accent" : "surface", { radius: 0 }));
          els.push(stage({ ...c, image: pair[i] }, { x: 566, y: y + 26, w: ctx.W - 566 - 40, h: h - 52 }, { focusY: 50 }));
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: f.x, y: y + h / 2 - 126, w: 440, h: 54 }, { size: 34, weight: 700, lineHeight: 1.3 }));
          els.push(copy(c, r.role, r.text, { x: f.x, y: y + h / 2 - 62, w: 440, h: 200 }, { part: r.part, size: 40, weight: 400, lineHeight: 1.28 }));
        });
        return { texture: "none", background: "background", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "ide-legenda", family: "ideia", label: "Cena e legenda", hint: "A cena toma a página e a frase vira legenda", kinds: ["image", "step", "quote", "cover"],
      build: (c, ctx) => {
        const f = field(ctx);
        const probe = block(c, { x: f.x, y: 0, w: f.w * 0.86, h: 210 }, { max: 100, lines: 2, size: 38 });
        const dy = f.bottom - 14 - probe.end;
        const top = isStory(ctx) ? 230 : 70;
        const first = inkSpan(probe.els[0] as Parameters<typeof inkSpan>[0]).top + dy;
        return { texture: "none", background: "accent", elements: [stage(c, { x: 10, y: top, w: ctx.W - 20, h: first - 56 - top }, { focusY: 50 }), ...probe.els.map(e => ({ ...e, y: Math.round(e.y + dy) })), ...sign(ctx)] };
      },
    },
  ];
}
