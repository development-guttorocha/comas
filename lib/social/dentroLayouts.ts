import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type CanvasTexture, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { isPair, rowsOf } from "./ensaioLayouts";
import { ideaById, ideaUrls, isIdeaScene, sceneSize, type Idea } from "./ideias";
import { block, floor, sceneOf, stage, title } from "./ideiaLayouts";
import { copy, field, inRow, inkSpan, inkWidth, invite, isCta, isStory, rect, sign, support, type HeadOpts } from "./recorte";
import { sceneUrls } from "./scenePhotos";

/**
 * Por Dentro: o que se vê por fora e o que está por baixo. Três tratamentos tirados da análise das
 * referências: tinta chapada com trama e fita de palavras, varredura de tela com itálico grande, e foto
 * quente com as palavras espalhadas pela linha. A história escolhe o tratamento.
 */

type Skin = { texture: CanvasTexture; veil?: "weave" | "scan"; dark: boolean; dot?: CanvasColor };
const SKINS: Record<string, Skin> = {
  boneca: { texture: "none", veil: "weave", dark: false },
  trav: { texture: "stripes", dark: true, dot: "accent" },
  cabeca: { texture: "none", veil: "scan", dark: true },
  porta: { texture: "none", dark: false },
};
/** A história da cena que está na página. Foto da pessoa: a primeira. */
function storyOf(c: SlideContent): Idea {
  const src = [c.image ?? "", ...ideaUrls(c.photos)].find(isIdeaScene) ?? "";
  return ideaById(/\/([a-z]+)-\d+\.webp$/.exec(src)?.[1] ?? "trav");
}
const skinOf = (c: SlideContent): Skin => SKINS[storyOf(c).id] ?? SKINS.porta!;

/** Página pronta: textura no fundo, véu por cima de tudo e assinatura. */
function page(c: SlideContent, ctx: LayoutCtx, background: CanvasColor, elements: CanvasElement[]) {
  const skin = skinOf(c);
  const veil = skin.veil ? [shapeEl("decor", "veil", { x: 0, y: 0, w: ctx.W, h: ctx.H }, skin.dark && background === "accent" ? "white" : "black", { glyph: skin.veil, opacity: skin.dark && background === "accent" ? 0.12 : 0.075 })] : [];
  return { texture: skin.texture, background, elements: [...elements, ...sign(ctx), ...veil] };
}

/** Objeto com a fita passando por trás e pela frente. */
function girdle(c: SlideContent, ctx: LayoutCtx, y: number, h: number): CanvasElement[] {
  const band = isStory(ctx) ? 96 : 84;
  const rw = 900;
  const rh = 230;
  const x = (ctx.W - rw) / 2;
  const mid = y + h * 0.63;
  const ribbon = { borderWidth: band, rotation: 0 };
  return [
    shapeEl("decor", "ribbon-back", { x, y: mid - rh + band / 2, w: rw, h: rh }, "accentSoft", ribbon),
    stage(c, { x: 150, y, w: ctx.W - 300, h }),
    shapeEl("decor", "ribbon-front", { x, y: mid - band / 2, w: rw, h: rh }, "accentSoft", { ...ribbon, glyph: storyOf(c).word ?? "por dentro" }),
  ];
}

/** Manchete com as palavras espalhadas de margem a margem. */
function spread(c: SlideContent, box: Frame, o: HeadOpts = {}): { lines: CanvasTextEl[]; end: number } {
  const t = title(c, { ...box, w: box.w * 0.9 }, { lines: 5, max: 150, ...o });
  // Linha curta demais abriria um buraco no meio da frase: fica como está.
  const wide = (l: CanvasTextEl) => /\s/.test(l.text) && inkWidth(l) > box.w * 0.56;
  return { end: t.end, lines: t.lines.map(l => ({ ...l, x: box.x, w: box.w, ...(wide(l) ? { spread: true } : {}) })) };
}

/** Três palavras no alto, uma em cada ponta e uma no meio. */
const header = (c: SlideContent, ctx: LayoutCtx, words: readonly string[]): CanvasElement => {
  const f = field(ctx);
  return textEl("decor", words.join(" "), { x: f.x, y: f.y - 14, w: f.w, h: 44 }, { size: 30, weight: 500, lineHeight: 1.3, spread: true });
};

const lower = (els: CanvasElement[], dy: number) => els.map(e => ({ ...e, y: Math.round(e.y + dy) }));

/** Foto do nicho (ou da pessoa) na página inteira. */
const photo = (c: SlideContent, ctx: LayoutCtx, o: Partial<CanvasImageEl> = {}) =>
  imageEl("image", c.image && !isIdeaScene(c.image) ? c.image : sceneUrls(c.photos)[0] ?? sceneOf(c), { x: 0, y: 0, w: ctx.W, h: ctx.H }, o);

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function dentroLayouts(): LayoutDef[] {
  return [
    {
      id: "dnt-fita", family: "dentro", label: "Fita de palavras", hint: "Frase no alto e o objeto com uma palavra correndo em volta", kinds: ["cover", "quote", "cta", "step", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = block(c, { x: f.x, y: f.y, w: f.w, h: f.h * 0.4 }, { max: 118 });
        const y = b.end + 30;
        return page(c, ctx, "accent", [...girdle(c, ctx, y, floor(ctx) - y), ...b.els]);
      },
    },
    {
      id: "dnt-palco", family: "dentro", label: "Objeto e frase", hint: "Frase no alto e o objeto embaixo, com a textura da história", kinds: ["step", "cover", "cta", "quote", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = block(c, { x: f.x, y: f.y, w: f.w, h: f.h * (isStory(ctx) ? 0.34 : 0.4) }, { max: 128 });
        const y = b.end + 40;
        return page(c, ctx, "accent", [stage(c, { x: 60, y, w: ctx.W - 120, h: floor(ctx) - y }), ...b.els]);
      },
    },
    {
      id: "dnt-pe", family: "dentro", label: "Objeto no alto", hint: "O objeto primeiro e a frase no pé, em fundo claro", kinds: ["step", "cover", "cta", "quote", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const probe = block(c, { x: f.x, y: 0, w: f.w, h: f.h * 0.36 }, { max: 118 });
        const dy = f.bottom - 14 - probe.end;
        const top = isStory(ctx) ? 230 : 96;
        const first = inkSpan(probe.els[0] as CanvasTextEl).top + dy;
        return page(c, ctx, "background", [stage(c, { x: 60, y: top, w: ctx.W - 120, h: first - 60 - top }), ...lower(probe.els, dy)]);
      },
    },
    {
      id: "dnt-carimbo", family: "dentro", label: "Duas tintas", hint: "O objeto impresso em duas tintas chapadas, com a frase no pé", kinds: ["step", "quote", "image", "cover", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const probe = block(c, { x: f.x, y: 0, w: f.w, h: f.h * 0.36 }, { max: 118 });
        const dy = f.bottom - 14 - probe.end;
        const first = inkSpan(probe.els[0] as CanvasTextEl).top + dy;
        const top = isStory(ctx) ? 230 : 90;
        const cut = first - 56;
        return page(c, ctx, "accentSoft", [
          rect({ x: 0, y: 0, w: ctx.W, h: cut }, "accent", { radius: 0 }),
          stage(c, { x: 60, y: top, w: ctx.W - 120, h: cut - top }, { tone: "stamp", stampLevel: 62, duoLight: "surface", duoDark: "accentSoft" }),
          ...lower(probe.els, dy),
        ]);
      },
    },
    {
      id: "dnt-recados", family: "dentro", label: "Recados", hint: "O objeto no meio e três recados apontando para ele", kinds: ["step", "image", "cover", "quote", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const b = block(c, { x: f.x, y: f.y, w: f.w, h: f.h * 0.3 }, { max: 112, lines: 3 });
        const y = b.end + 44;
        const h = floor(ctx) - y;
        const notes = storyOf(c).notes ?? [];
        const s = { font: "hand" as const, size: ctx.W > 1080 ? 42 : 48, weight: 500, lineHeight: 1.05, align: "center" as const };
        // Os recados seguem os três objetos: numa página baixa a cena encolhe e eles se aproximam.
        const box = { x: 60, y: y + 200, w: ctx.W - 120, h: h - 200 };
        const [sw, sh] = sceneSize(sceneOf(c));
        const drawn = Math.min(box.w, (box.h * sw) / sh);
        const w = Math.min(300, drawn * 0.31);
        const spots = ([[0.18, 6, 62], [0.52, 6, 84], [0.82, 130, 104]] as const).map(([at, top, rotation]) => {
          const x = ctx.W / 2 + (at - 0.5) * drawn;
          return { text: { x: x - w / 2, y: y + top, w, h: 100 }, pen: { x: x - 20, y: y + top + 106, w: 90, h: 70 }, o: { rotation } };
        });
        const els = spots.slice(0, notes.length).flatMap(({ text, pen, o }, i): CanvasElement[] => [
          textEl("decor", notes[i]!, text, s),
          { ...shapeEl("decor", "arrow", pen, "contrast", { borderWidth: 6 }), ...o },
        ]);
        return page(c, ctx, "background", [stage(c, box), ...els, ...b.els]);
      },
    },
    {
      id: "dnt-cascata", family: "dentro", label: "Cascata", hint: "A mesma pergunta repetida em cascata, com o objeto e a frase", kinds: ["quote", "cover", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const probe = block(c, { x: f.x, y: 0, w: f.w, h: f.h * 0.36 }, { max: 112 });
        const dy = f.bottom - 14 - probe.end;
        const first = inkSpan(probe.els[0] as CanvasTextEl).top + dy;
        const n = 5;
        const tall = 104;
        const step = Math.min(isStory(ctx) ? 112 : 84, (first - 70 - f.y - tall) / n);
        const word: CanvasTextEl = {
          ...textEl("decor", `${storyOf(c).word ?? "e se"}?`, { x: f.x + n * 44, y: f.y + n * step, w: 620, h: tall }, { font: "serif", size: 80, weight: 500, lineHeight: 1, color: "contrast", fill: "accentSoft", variant: "tarja", hug: true, align: "left" }),
          echo: { n, dx: -44, dy: -step },
        };
        return page(c, ctx, "accent", [stage(c, { x: 520, y: f.y + 30, w: ctx.W - 540, h: first - 90 - f.y }), word, ...lower(probe.els, dy)]);
      },
    },
    {
      id: "dnt-aspas", family: "dentro", label: "Citação", hint: "Três palavras no alto, frase grande e uma barra de cor ao lado", kinds: ["quote", "cover", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const words = (storyOf(c).beats[0]?.[0] ?? "olhe por dentro").toLowerCase().split(" ");
        const b = block(c, { x: f.x + 52, y: f.y + 110, w: f.w - 52, h: f.h * 0.42 }, { max: 132 });
        const y = b.end + 40;
        return page(c, ctx, "accent", [
          ...(words.length === 3 ? [header(c, ctx, words)] : []),
          rect({ x: f.x, y: f.y + 110, w: 12, h: b.end - f.y - 110 }, "accentSoft", { radius: 0 }),
          stage(c, { x: 200, y, w: ctx.W - 220, h: floor(ctx) - y }),
          ...b.els,
        ]);
      },
    },
    {
      id: "dnt-lista", family: "dentro", label: "Lista", hint: "Itens com espaço e o objeto da história no canto", kinds: ["checklist", "free", "before_after"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 5);
        const scene = stage(c, { x: f.x + f.w - 250, y: f.y - 34, w: 290, h: 290 }, { focusY: 50 });
        const t = title(c, { x: f.x, y: f.y, w: f.w - 280, h: 250 }, { max: 96, lines: 4 });
        const note = c.note && !isPair(c) ? copy(c, "note", c.note, { x: f.x, y: f.bottom - 58, w: f.w, h: 60 }, { size: 34, weight: 400 }) : null;
        const top = Math.max(t.end, f.y + 256) + 56;
        const row = Math.min(isStory(ctx) ? 190 : 170, (f.bottom - (note ? 92 : 0) - top) / Math.max(1, rows.length));
        const els: CanvasElement[] = [...t.lines, scene];
        rows.forEach((r, i) => {
          const y = top + i * row;
          const x = f.x + (r.label ? 230 : 84);
          if (i) els.push(shapeEl("decor", "line", { x, y, w: f.x + f.w - x, h: 2 }, "contrast", { opacity: 0.35 }));
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: f.x, y: y + row / 2 - 28, w: 216, h: 56 }, { size: 32, weight: 700, lineHeight: 1.3 }));
          else els.push(shapeEl("decor", "circle", { x: f.x + 4, y: y + row / 2 - 17, w: 34, h: 34 }, i ? "transparent" : skinOf(c).dot ?? "accentSoft", { borderWidth: 4, borderColor: i ? "contrast" : skinOf(c).dot ?? "accentSoft" }));
          els.push(inRow(copy(c, r.role, r.text, { x, y: 0, w: f.x + f.w - x, h: row - 14 }, { part: r.part, size: 42, weight: 500, lineHeight: 1.2 }), y, row));
        });
        if (note) els.push(note);
        return page(c, ctx, "background", els);
      },
    },
    {
      id: "dnt-metade", family: "dentro", label: "Por fora e por dentro", hint: "A página partida ao meio, com o objeto em dois estados", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 2);
        const from = sceneOf(c);
        const pair = [from, [...ideaUrls(c.photos)].reverse().find(s => s !== from) ?? from];
        const t = title(c, { x: f.x, y: f.y, w: f.w, h: 190 }, { max: 104, lines: 2 });
        const top = t.end + 56;
        const half = ctx.W / 2;
        const els: CanvasElement[] = [];
        rows.forEach((r, i) => {
          const x = i * half;
          els.push(rect({ x, y: top, w: half, h: ctx.H - top }, i ? "accent" : "surface", { radius: 0 }));
          const pic = isStory(ctx) ? 620 : 470;
          els.push(stage({ ...c, image: pair[i] }, { x: x + 34, y: top + 50, w: half - 68, h: pic }, i ? {} : { tone: "stamp", stampLevel: 62, duoLight: "accent", duoDark: "primary" }));
          const tx = i ? half + 44 : f.x;
          const tw = i ? half - 44 - f.x : half - f.x - 34;
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: tx, y: top + pic + 84, w: tw, h: 50 }, { size: 34, weight: 700, lineHeight: 1.3 }));
          els.push(copy(c, r.role, r.text, { x: tx, y: top + pic + 142, w: tw, h: 220 }, { part: r.part, size: 38, weight: 400, lineHeight: 1.3 }));
        });
        return page(c, ctx, "background", [...els, ...t.lines]);
      },
    },
    {
      id: "dnt-foto", family: "dentro", label: "Palavras na foto", hint: "Sua foto na página inteira e a frase espalhada de margem a margem", kinds: ["cover", "quote", "image", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const t = spread(c, { x: f.x, y: 0, w: f.w, h: f.h * 0.46 }, { color: "white", accent: "white" });
        const s = support(c, { x: f.x, y: t.end + 40, w: 700, h: 150 }, { size: 38, weight: 400, color: "white" });
        const cta = isCta(c);
        const end = (s ? s.y + s.h : t.end) + (cta ? 130 : 0);
        const dy = f.bottom - 14 - end;
        const els = [...t.lines, ...(s ? [s] : []), ...invite(c, { x: f.x, y: end - 96, w: 620, h: 96 }, { align: "left" })];
        // Frase longa sobe além da sombra do pé: a foto inteira escurece um pouco.
        const high = t.lines[0]!.y + dy + t.lines[0]!.h / 2 < ctx.H * 0.55;
        return { texture: "none", background: "primary", elements: [photo(c, ctx, { shade: "bottom", texture: "grain", ...(high ? { overlay: 0.28 } : {}) }), ...lower(els, dy), ...sign(ctx, { color: "white" })] };
      },
    },
    {
      id: "dnt-perfil", family: "dentro", label: "Foto na cabeça", hint: "Sua foto dentro de um perfil, com a frase no pé", kinds: ["cover", "quote", "image", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const probe = block(c, { x: f.x, y: 0, w: f.w, h: f.h * 0.34 }, { max: 118 });
        const dy = f.bottom - 14 - probe.end;
        const first = inkSpan(probe.els[0] as CanvasTextEl).top + dy;
        const top = isStory(ctx) ? 220 : 96;
        const h = first - 64 - top;
        const w = Math.min(ctx.W - 2 * f.x, h * 0.86);
        return { texture: "stripes", background: "accent", elements: [photo(c, ctx, { x: f.x, y: top, w, h, mask: "head" }), ...lower(probe.els, dy), ...sign(ctx)] };
      },
    },
  ];
}
