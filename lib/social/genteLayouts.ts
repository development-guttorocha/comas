import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type CanvasTexture, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { isPair, rowsOf } from "./ensaioLayouts";
import { lineMetrics } from "./fontMetrics";
import { ideaById, ideaUrls, isIdeaScene, sceneSize, type Idea } from "./ideias";
import { floor, sceneOf, stage, title as plainTitle } from "./ideiaLayouts";
import { copy, field, inRow, inkSpan, inkWidth, invite, isCta, isStory, rect, sign, support, type HeadOpts } from "./recorte";
import { tilt } from "./mesaLayouts";
import { sceneUrls } from "./scenePhotos";

/**
 * Mão de Gente: o que tem marca de quem fez. Miçanga com letra, etiqueta costurada, tinta gasta, menu com
 * cursor, moldura de seleção, mosaico de pixels e luz vazada, tirados da análise das tendências de 2027.
 */

const TEXTURE: Record<string, CanvasTexture> = { micanga: "grain", cromo: "grain", abas: "pixels", vitrine: "grain" };
function storyOf(c: SlideContent): Idea {
  const src = [c.image ?? "", ...ideaUrls(c.photos)].find(isIdeaScene) ?? "";
  return ideaById(/\/([a-z]+)-\d+\.webp$/.exec(src)?.[1] ?? "cromo");
}
const page = (c: SlideContent, ctx: LayoutCtx, background: CanvasColor, elements: CanvasElement[]) => ({ texture: TEXTURE[storyOf(c).id] ?? ("none" as const), background, elements: [...elements, ...sign(ctx)] });
const lower = (els: CanvasElement[], dy: number) => els.map(e => ({ ...e, y: Math.round(e.y + dy) }));
/** A palavra da página: a categoria, quando o modelo tem uma, ou a palavra da história. */
const wordOf = (c: SlideContent) => (c.eyebrow || storyOf(c).word || "feito à mão").trim();
const isPhoto = (c: SlideContent) => !isIdeaScene(sceneOf(c)) || Boolean(sceneUrls(c.photos)[0]);
const photo = (c: SlideContent, ctx: LayoutCtx, o: Partial<CanvasImageEl> = {}) =>
  imageEl("image", c.image && !isIdeaScene(c.image) ? c.image : sceneUrls(c.photos)[0] ?? sceneOf(c), { x: 0, y: 0, w: ctx.W, h: ctx.H }, o);

type Stack = HeadOpts & { fill?: boolean; tall?: boolean };
/** Parte cada linha em duas, no ponto mais equilibrado, para a frase ocupar mais altura. */
const halve = (l: CanvasTextEl): CanvasTextEl[] => {
  const words = l.text.split(" ");
  if (words.length < 2) return [l];
  let best = { cost: Infinity, parts: [l.text] };
  for (let i = 1; i < words.length; i++) {
    const parts = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (parts.some(t => t.length < 5)) continue;
    const cost = Math.max(...parts.map(text => inkWidth({ ...l, text }))) * (words[i - 1]!.length < 3 ? 1.3 : 1);
    if (cost < best.cost) best = { cost, parts };
  }
  return best.parts.map((text, i) => ({ ...l, id: `${l.id}${i ? "b" : ""}`, text }));
};
/**
 * Manchete empilhada pela altura real de cada fonte: larga e estreita se alternam sem encostar. Com `fill`,
 * cada linha cresce até a largura toda; `tall` parte uma frase de duas linhas em quatro quando sobra página.
 */
function title(c: SlideContent, box: Frame, { fill, tall: split, ...o }: Stack = {}): { lines: CanvasTextEl[]; end: number } {
  const base = plainTitle(c, box, o).lines;
  const cut = split && base.length < 3 ? base.flatMap(halve) : base;
  const lines = cut.map((l, i) => ({ ...(i % 2 && base[1] ? base[1] : base[0]!), id: l.id, part: i, text: l.text }));
  const metric = (l: CanvasTextEl) => lineMetrics(l.webFont, l.weight, Boolean(l.italic));
  const raw = lines.map(l => {
    const wide = (box.w - 6) / (inkWidth({ ...l, size: 100 }) / 100);
    return fill ? Math.min(330 * (0.62 / metric(l).cap), wide) : Math.min(l.size, wide);
  });
  const gap = (i: number) => {
    const prev = lines[i - 1]!;
    const hang = !prev.upper && /[gjpqyç,]/.test(prev.text) ? metric(prev).drop * raw[i - 1]! : 0;
    const accent = (lines[i]!.upper ? /[áàâãéêíóôõú]/i : /[ÁÀÂÃÉÊÍÓÔÕÚ]/).test(lines[i]!.text) ? 0.2 * raw[i]! : 0;
    return Math.max(hang, 0) + accent + (fill ? 26 : 22);
  };
  const tall = lines.reduce((y, l, i) => y + metric(l).cap * raw[i]! + (i ? gap(i) : 0), 0);
  const k = Math.min(1, box.h / tall);
  let y = box.y;
  const out = lines.map((l, i): CanvasTextEl => {
    const f = metric(l);
    const size = Math.max(24, Math.floor(raw[i]! * k));
    const h = Math.ceil(size * (l.lineHeight ?? 1.1));
    y += f.cap * size + (i ? gap(i) * k : 0);
    return { ...l, size, h, x: box.x, w: box.w + 6, y: Math.round(y - h / 2 - ((f.asc - f.desc) / 2) * size), rotation: 0 };
  });
  const last = out.at(-1)!;
  return { lines: out, end: Math.round(y + (last.upper || !/[gjpqyç,]/.test(last.text) ? 0 : metric(last).drop * last.size)) };
}

/** Palavras em miçangas: uma por linha quando não cabem juntas. */
function beads(c: SlideContent, box: Frame, max = 170): CanvasTextEl {
  const words = wordOf(c).toLocaleUpperCase("pt-BR").split(/\s+/);
  const lines: string[] = [];
  for (const w of words) {
    const last = lines.at(-1);
    if (last && `${last} ${w}`.length <= 8) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  const longest = Math.max(...lines.map(l => [...l].reduce((n, ch) => n + (ch === " " ? 0.42 : 0.98), 0)));
  const size = Math.floor(Math.min(max, box.w / longest, box.h / (lines.length * 1.06)));
  const h = Math.ceil(lines.length * size * 1.06) + 8;
  return textEl(c.eyebrow ? "eyebrow" : "decor", lines.join("\n"), { x: box.x, y: Math.round(box.y + (box.h - h) * 0.3), w: box.w, h }, { variant: "beads3d", size, weight: 700, upper: true, align: "center", lineHeight: 1.06 });
}
const patch = (c: SlideContent, box: Frame, shape: "patch-oval" | "patch-tag", rotation: number, fill: CanvasColor = "accentSoft") =>
  shapeEl("decor", shape, box, fill, { glyph: /vitrine-1\./.test(sceneOf(c)) ? "fechado" : storyOf(c).word ?? "feito à mão", borderColor: "contrast", rotation });

/** Frase no pé da página; devolve onde a tinta começa. */
function foot(c: SlideContent, ctx: LayoutCtx, share: number, o: Parameters<typeof block>[2] = {}) {
  const f = field(ctx);
  const probe = block(c, { x: f.x, y: 0, w: f.w, h: f.h * share }, { max: 120, ...o });
  const dy = f.bottom - 14 - probe.end;
  return { els: lower(probe.els, dy), first: inkSpan(probe.els[0] as CanvasTextEl).top + dy };
}
/** Título, apoio e convite empilhados. */
function block(c: SlideContent, box: Frame, { size = 40, ...o }: Stack & { size?: number } = {}) {
  const t = title(c, box, o);
  const els: CanvasElement[] = [...t.lines];
  let end = t.end;
  const s = support(c, { x: box.x, y: end + 44, w: Math.min(box.w, 760), h: 200 }, { size, weight: 500, lineHeight: 1.32 });
  if (s) { els.push(s); end = s.y + s.h; }
  if (isCta(c)) { els.push(...invite(c, { x: box.x, y: end + 30, w: 620, h: 96 }, { align: "left" })); end += 126; }
  return { els, end };
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function genteLayouts(): LayoutDef[] {
  return [
    {
      id: "mao-cobre", family: "gente", label: "Título que enche", hint: "Cada linha ocupa a largura toda, com o objeto e uma etiqueta costurada", kinds: ["cover", "quote", "cta", "step", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const [sw, sh] = sceneSize(sceneOf(c));
        const low = sh / sw < 0.55;
        const b = block(c, { x: f.x, y: f.y, w: f.w, h: f.h * (low ? 0.52 : isStory(ctx) ? 0.36 : 0.42) }, { fill: true, lines: 4, max: 200, tall: low });
        const y = b.end + 24;
        const h = floor(ctx) - y;
        const drawn = Math.min(h, ((ctx.W - 60) * sh) / sw);
        // Com espaço acima do objeto a etiqueta fica lá, para não cobrir nada.
        const free = h - drawn > 170;
        const at = free ? y + h - drawn - 150 : y + h - 128;
        return page(c, ctx, "accent", [stage(c, { x: 30, y, w: ctx.W - 60, h }), ...(free || !low ? [patch(c, { x: ctx.W - f.x - 280, y: at, w: 290, h: 128 }, "patch-oval", -7)] : []), ...b.els]);
      },
    },
    {
      id: "mao-palco", family: "gente", label: "Objeto e frase", hint: "Frase no alto e o objeto embaixo, em cor chapada", kinds: ["step", "cover", "cta", "quote", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = block(c, { x: f.x, y: f.y, w: f.w, h: f.h * (isStory(ctx) ? 0.34 : 0.38) }, { max: 126 });
        const y = b.end + 36;
        return page(c, ctx, "accent", [stage(c, { x: 50, y, w: ctx.W - 100, h: floor(ctx) - y }, { focusY: 62 }), ...b.els]);
      },
    },
    {
      id: "mao-pe", family: "gente", label: "Objeto no alto", hint: "O objeto primeiro e a frase no pé, em fundo claro", kinds: ["step", "cover", "cta", "quote", "image"],
      build: (c, ctx) => {
        const b = foot(c, ctx, 0.36);
        const top = isStory(ctx) ? 230 : 92;
        return page(c, ctx, "background", [stage(c, { x: 50, y: top, w: ctx.W - 100, h: b.first - 58 - top }), ...b.els]);
      },
    },
    {
      id: "mao-micanga", family: "gente", label: "Palavra em miçangas", hint: "Foto na página inteira com luz vazada e uma palavra montada em miçangas 3D", kinds: ["cover", "quote", "image", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = foot(c, ctx, 0.28, { max: 92, color: "white", accent: "white", size: 38 });
        const els = b.els.map(e => (e.type === "text" && !isCta(c) ? { ...e, color: "white" as CanvasColor } : e));
        const word = beads(c, { x: f.x - 40, y: f.y, w: f.w + 80, h: b.first - 70 - f.y });
        return {
          texture: "none", background: "primary",
          elements: [photo(c, ctx, { shade: "bottom", texture: "grain", overlay: 0.24 }), shapeEl("decor", "veil", { x: 0, y: 0, w: ctx.W, h: ctx.H }, "#FF6A2B", { glyph: "leak", opacity: 0.62 }), word, ...els, ...sign(ctx, { color: "white" })],
        };
      },
    },
    {
      id: "mao-fio", family: "gente", label: "Miçangas e objeto", hint: "A palavra em miçangas no alto, o objeto no meio e a frase no pé", kinds: ["quote", "cover", "cta", "step", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = foot(c, ctx, 0.3, { max: 104 });
        const word = beads(c, { x: f.x - 30, y: f.y - 20, w: f.w + 60, h: isStory(ctx) ? 300 : 210 }, 128);
        const y = word.y + word.h + 24;
        return page(c, ctx, "accent", [stage(c, { x: 80, y, w: ctx.W - 160, h: b.first - 50 - y }), word, ...b.els]);
      },
    },
    {
      id: "mao-copia", family: "gente", label: "Menu com cursor", hint: "O objeto com um menu aberto e uma opção escolhida", kinds: ["quote", "cover", "step", "cta", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = block(c, { x: f.x, y: f.y, w: f.w, h: f.h * 0.34 }, { max: 122 });
        const y = b.end + 40;
        const h = floor(ctx) - y;
        const menu = shapeEl("decor", "menu", { x: ctx.W - f.x - 390, y: y + 10, w: 410, h: 262 }, "surface", { glyph: `Copiar/Colar/*${storyOf(c).id === "abas" ? "Fechar todas" : "Fazer do meu jeito"}`, borderColor: storyOf(c).id === "cromo" ? "primary" : "accent" });
        return page(c, ctx, "accent", [stage(c, { x: 50, y: y + 180, w: ctx.W - 100, h: h - 180 }), menu, ...b.els]);
      },
    },
    {
      id: "mao-tinta", family: "gente", label: "Tinta gasta", hint: "A frase em degraus com tinta de carimbo velho e luz vazada no fundo", kinds: ["quote", "cover", "step", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const t = title(c, { x: f.x, y: 0, w: f.w * 0.86, h: f.h * 0.66 }, { max: 190, lines: 5 });
        const s = support(c, { x: f.x, y: t.end + 60, w: 620, h: 150 }, { size: 40, weight: 500 });
        const end = (s ? s.y + s.h : t.end) + (isCta(c) ? 126 : 0);
        const dy = f.y + (f.h - end) / 2;
        // Cada linha anda para o lado sem sair da margem.
        const lines = t.lines.map((l, i) => ({ ...l, x: Math.round(f.x + (f.w - inkWidth(l)) * [0, 0.55, 0.15, 0.9, 0.35][i % 5]!), w: Math.ceil(inkWidth(l)) + 20, ink: "worn" as const }));
        return {
          texture: "grain", background: "background",
          elements: [shapeEl("decor", "veil", { x: 0, y: 0, w: ctx.W, h: ctx.H }, "accent", { glyph: "leak", opacity: 0.55 }), ...lower([...lines, ...(s ? [s] : []), ...invite(c, { x: f.x, y: end - 96, w: 620, h: 96 }, { align: "left" })], dy), ...sign(ctx)],
        };
      },
    },
    {
      id: "mao-moldura", family: "gente", label: "Moldura de seleção", hint: "A frase selecionada como numa tela de edição, com o objeto embaixo", kinds: ["step", "quote", "cover", "cta", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const t = title(c, { x: f.x, y: f.y + 34, w: f.w - 50, h: f.h * 0.3 }, { max: 124, lines: 4 });
        const wide = Math.min(f.w, Math.max(...t.lines.map(inkWidth)) + 62);
        const s = support(c, { x: f.x, y: t.end + 74, w: 760, h: 170 }, { size: 40, weight: 400 });
        const cta = isCta(c);
        const end = (s ? s.y + s.h : t.end + 40) + (cta ? 130 : 0);
        const y = end + 30;
        return page(c, ctx, "background", [
          stage(c, { x: 50, y, w: ctx.W - 100, h: floor(ctx) - y }, { focusY: 55 }),
          shapeEl("decor", "select-frame", { x: f.x, y: f.y, w: wide, h: t.end - f.y + 36 }, "contrast", { borderWidth: 4 }),
          ...t.lines.map(l => ({ ...l, x: f.x + 30 })), ...(s ? [s] : []), ...invite(c, { x: f.x, y: end - 96, w: 620, h: 96 }, { align: "left" }),
        ]);
      },
    },
    {
      id: "mao-explosao", family: "gente", label: "Explosão", hint: "O objeto dentro de uma explosão de cor e a frase no pé", kinds: ["cover", "quote", "cta", "image", "step"],
      build: (c, ctx) => {
        const b = foot(c, ctx, 0.36);
        const top = isStory(ctx) ? 220 : 80;
        const h = b.first - 50 - top;
        const d = Math.min(ctx.W - 120, h);
        return page(c, ctx, "accent", [
          shapeEl("decor", "burst", { x: (ctx.W - d * 1.12) / 2, y: top + (h - d) / 2, w: d * 1.12, h: d }, "accentSoft"),
          stage(c, { x: (ctx.W - d * 0.78) / 2, y: top + (h - d * 0.74) / 2, w: d * 0.78, h: d * 0.74 }, { focusY: 50 }),
          ...b.els,
        ]);
      },
    },
    {
      id: "mao-foco", family: "gente", label: "Fora de foco", hint: "Uma palavra enorme que perde o foco, com o objeto na frente e a frase no pé", kinds: ["step", "quote", "cover", "cta", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = foot(c, ctx, 0.34);
        const word = storyOf(c).word ?? "original";
        const probe = title({ ...c, title: word, quote: word }, { x: f.x, y: f.y, w: f.w, h: 300 }, { max: 230, lines: 2 }).lines[0]!;
        const big: CanvasTextEl = { ...probe, id: `${probe.id}-foco`, role: "decor", part: undefined, ink: "blur" };
        const y = inkSpan(big).base + 30;
        return page(c, ctx, "background", [big, stage(c, { x: 50, y, w: ctx.W - 100, h: b.first - 56 - y }), ...b.els]);
      },
    },
    {
      id: "mao-cartao", family: "gente", label: "Cartão na foto", hint: "Foto na página inteira, frase clara e um cartão pequeno com o recado", kinds: ["cover", "quote", "image", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const t = title(c, { x: f.x, y: f.y, w: f.w, h: f.h * 0.36 }, { max: 128, color: "white", accent: "white" });
        const s = support(c, { x: 0, y: 0, w: 430, h: 220 }, { size: 36, weight: 500, color: "contrast" });
        const cta = isCta(c);
        const h = (s ? s.h : 0) + 92;
        const y = f.bottom - h - 20 - (cta ? 130 : 0);
        const x = ctx.W - f.x - 510;
        const card: CanvasElement[] = s ? tilt([shapeEl("decor", "rect", { x, y, w: 510, h }, "surface", { radius: 10, shadow: "soft" }), { ...s, x: x + 40, y: y + 54, color: "primary" }], -3, x + 255, y + h / 2) : [];
        return {
          texture: "none", background: "primary",
          elements: [photo(c, ctx, { shade: "top", texture: "grain", overlay: 0.2 }), ...t.lines, ...card, ...(cta ? invite(c, { x: f.x, y: f.bottom - 100, w: 620, h: 96 }, { align: "left" }) : []), ...(s && c.eyebrow ? [shapeEl("decor", "patch-tag", { x: x + 210, y: y - 78, w: 330, h: 96 }, "accentSoft", { glyph: c.eyebrow, borderColor: "contrast", rotation: 4 })] : []), ...sign(ctx, { color: "white" })],
        };
      },
    },
    {
      id: "mao-lista", family: "gente", label: "Lista", hint: "Itens com espaço, o objeto da história no canto e o primeiro marcado", kinds: ["checklist", "free", "before_after"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 5);
        const t = title(c, { x: f.x, y: f.y, w: f.w - 300, h: 250 }, { max: 96, lines: 4 });
        const pic = isPhoto(c) ? [] : [stage(c, { x: f.x + f.w - 260, y: f.y - 30, w: 310, h: 280 }, { focusY: 50 })];
        const note = c.note && !isPair(c) ? copy(c, "note", c.note, { x: f.x, y: f.bottom - 58, w: f.w, h: 60 }, { size: 34, weight: 400 }) : null;
        const top = Math.max(t.end, f.y + 250) + 56;
        const row = Math.min(isStory(ctx) ? 190 : 168, (f.bottom - (note ? 92 : 0) - top) / Math.max(1, rows.length));
        const els: CanvasElement[] = [...t.lines, ...pic];
        rows.forEach((r, i) => {
          const y = top + i * row;
          const x = f.x + (r.label ? 230 : 92);
          els.push(rect({ x: f.x, y: y + 7, w: f.w, h: row - 14 }, i ? "surface" : "accentSoft", { radius: 14 }));
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: f.x + 28, y: y + row / 2 - 26, w: 196, h: 52 }, { size: 31, weight: 700, lineHeight: 1.3 }));
          else els.push(textEl("decor", String(i + 1), { x: f.x + 28, y: y + row / 2 - 27, w: 52, h: 54 }, { size: 40, weight: 700, lineHeight: 1.3 }));
          els.push(inRow(copy(c, r.role, r.text, { x, y: 0, w: f.x + f.w - x - 28, h: row - 26 }, { part: r.part, size: 40, weight: 500, lineHeight: 1.18 }), y, row));
        });
        if (note) els.push(note);
        return page(c, ctx, "background", els);
      },
    },
    {
      id: "mao-antes", family: "gente", label: "Antes e depois", hint: "O objeto em dois estados, um em cada metade da página", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 2);
        const from = sceneOf(c);
        const pair = [from, [...ideaUrls(c.photos)].reverse().find(s => s !== from) ?? from];
        const t = title(c, { x: f.x, y: f.y, w: f.w, h: 190 }, { max: 104, lines: 2 });
        const top = t.end + 56;
        const half = ctx.W / 2;
        const pic = isStory(ctx) ? 600 : 440;
        const els = rows.flatMap((r, i): CanvasElement[] => {
          const tx = i ? half + 44 : f.x;
          const tw = half - 44 - f.x;
          return [
            rect({ x: i * half, y: top, w: half, h: ctx.H - top }, i ? "accent" : "surface", { radius: 0 }),
            stage({ ...c, image: pair[i] }, { x: i * half + 34, y: top + 56, w: half - 68, h: pic }),
            ...(r.label ? [textEl(r.label.role, r.label.text, { x: tx, y: top + pic + 92, w: tw, h: 50 }, { size: 34, weight: 700, lineHeight: 1.3 })] : []),
            copy(c, r.role, r.text, { x: tx, y: top + pic + 150, w: tw, h: 220 }, { part: r.part, size: 37, weight: 400, lineHeight: 1.3 }),
          ];
        });
        return page(c, ctx, "background", [...els, ...t.lines]);
      },
    },
  ];
}
