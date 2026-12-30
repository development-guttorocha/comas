import type { CanvasColor, CanvasElement, CanvasPathEl, Frame } from "./canvas";
import { arc, drawParts, oval, ring, shape, stroke, tube, type IlloLook, type Line, type Part, type Tint } from "./illustrations";

/**
 * Personagens montáveis: um busto feito de partes (pele, cabelo, óculos, chapéu, roupa, expressão). Cada parte é
 * um traço editável, e a receita (`CharacterLook`) diz o que entra. Roupa e chapéu seguem a paleta do post.
 */
export const SKINS = ["#F6D2BC", "#E8B08E", "#C98A62", "#9A5F3F", "#6B3F2A"] as const;
export const HAIR_COLORS = ["#1F1714", "#5A3220", "#A9572B", "#E3B75B", "#CFCAC4"] as const;
/** Sombra de cada tom de pele, na ordem de `SKINS`. */
export const SKIN_SHADES = ["#E9AE93", "#D08E6B", "#A96B46", "#7A4529", "#4E2B1C"] as const;
const LIP = ["#D9665F", "#C9574D", "#A8453B", "#7E3029", "#8A3A32"] as const;
const HAIR_LIGHT = ["#43342E", "#7D4A31", "#CB7843", "#F3D386", "#EAE6E1"] as const;

export type CharacterLook = {
  skin: 0 | 1 | 2 | 3 | 4;
  hairColor: 0 | 1 | 2 | 3 | 4;
  hair: "chanel" | "longo" | "cacheado" | "coque" | "curto" | "raspado" | "ondulado";
  eyes: "calmo" | "lado" | "fechado";
  mouth: "sorriso" | "riso" | "serio";
  glasses?: "redondo" | "gatinho" | "quadrado";
  hat?: "bone" | "gorro" | "lenco";
  beard?: boolean;
  top: "gola" | "camisa" | "jaqueta" | "regata";
  earring?: boolean;
};

const HEAD: Line = [302, 380, 318, 250, 400, 165, 510, 145, 622, 172, 695, 260, 704, 390, 690, 520, 634, 628, 556, 690, 500, 700, 440, 688, 362, 622, 312, 520];

const BACK: Record<CharacterLook["hair"], (c: Tint) => Part[]> = {
  chanel: c => [shape([[500, 60, 330, 80, 232, 200, 212, 400, 200, 600, 190, 745, 330, 770, 420, 700, 580, 700, 670, 770, 812, 745, 798, 600, 786, 400, 766, 200, 660, 80]], c)],
  longo: c => [shape([[500, 55, 320, 80, 225, 220, 215, 430, 190, 640, 150, 860, 170, 1060, 300, 1090, 420, 960, 580, 960, 700, 1090, 830, 1060, 850, 860, 808, 640, 785, 430, 772, 220, 670, 80]], c)],
  cacheado: c => [shape([ring(500, 345, i => (i % 2 ? 392 : 338), 26, 0.94)], c)],
  coque: c => [shape([ring(520, 10, i => (i % 2 ? 128 : 112), 14)], c)],
  curto: () => [],
  raspado: () => [],
  ondulado: c => [shape([[500, 50, 330, 70, 215, 190, 235, 330, 170, 440, 215, 570, 145, 690, 205, 820, 330, 850, 420, 740, 580, 740, 670, 850, 800, 820, 855, 690, 785, 570, 830, 440, 765, 330, 785, 190, 670, 70]], c)],
};
const FRONT: Record<CharacterLook["hair"], (c: Tint, l: Tint) => Part[]> = {
  chanel: (c, l) => [
    shape([[290, 390, 262, 250, 340, 120, 505, 84, 665, 120, 742, 250, 712, 390, 690, 318, 640, 296, 560, 306, 470, 304, 390, 300, 318, 316]], c),
    stroke([[372, 170, 352, 230, 350, 280], [452, 132, 436, 210, 440, 284], [560, 128, 566, 210, 556, 284]], l, 12),
  ],
  longo: (c, l) => [
    shape([[288, 520, 268, 380, 278, 230, 370, 110, 520, 84, 660, 128, 734, 260, 730, 400, 712, 520, 690, 380, 640, 268, 540, 196, 430, 268, 340, 330, 310, 420]], c),
    stroke([[540, 130, 450, 180, 360, 280], [580, 136, 650, 200, 690, 300]], l, 12),
  ],
  cacheado: c => [shape([[292, 372, 262, 300, 300, 250, 288, 190, 360, 172, 380, 110, 450, 126, 505, 84, 560, 126, 630, 110, 644, 172, 716, 192, 704, 250, 740, 300, 708, 372, 684, 300, 636, 270, 600, 236, 550, 262, 500, 232, 450, 262, 404, 236, 364, 272, 318, 300]], c)],
  coque: (c, l) => [
    shape([[290, 400, 272, 250, 360, 122, 510, 88, 650, 122, 734, 250, 712, 400, 690, 300, 610, 216, 500, 196, 392, 218, 314, 300]], c),
    stroke([[380, 190, 440, 140, 506, 112], [610, 190, 570, 140, 530, 112]], l, 12),
  ],
  curto: (c, l) => [
    shape([[292, 400, 268, 270, 330, 120, 470, 50, 640, 58, 748, 160, 738, 290, 712, 400, 698, 300, 640, 250, 540, 262, 430, 232, 340, 270, 310, 330]], c),
    stroke([[420, 116, 520, 96, 620, 120], [380, 190, 500, 162, 640, 184]], l, 12),
  ],
  raspado: c => [shape([[300, 372, 290, 260, 362, 152, 508, 118, 650, 152, 716, 262, 706, 372, 688, 282, 610, 224, 500, 214, 392, 226, 318, 284]], c)],
  ondulado: (c, l) => [
    shape([[290, 440, 258, 320, 286, 190, 400, 96, 560, 84, 690, 150, 744, 290, 716, 440, 700, 330, 620, 300, 566, 220, 500, 290, 400, 300, 322, 350]], c),
    stroke([[560, 124, 480, 190, 390, 230, 320, 280], [600, 130, 640, 210, 706, 260]], l, 12),
  ],
};

const face = (o: CharacterLook): Part[] => {
  const skin = SKINS[o.skin], shade = SKIN_SHADES[o.skin], lip = LIP[o.skin], hair = HAIR_COLORS[o.hairColor], look = o.eyes === "lado" ? 16 : 0;
  const eye = (x: number): Part[] => o.eyes === "fechado"
    ? [stroke([arc(x, 398, 48, 26, 0, 0.15, Math.PI - 0.15, 7)], "ink", 15)]
    : [
      shape([oval(x, 412, 50, 31, 10)], "#FFFFFF", { line: undefined }), shape([oval(x + look, 412, 27, 29, 10)], "ink", { line: undefined }), shape([oval(x + look + 9, 402, 8, 8, 6)], "#FFFFFF", { line: undefined }),
      shape([[x - 60, 412, x - 40, 380, x, 368, x + 40, 380, x + 60, 412, x + 36, 398, x, 392, x - 36, 398]], skin, { line: undefined }), stroke([[x - 58, 416, x - 32, 397, x, 391, x + 32, 397, x + 58, 414]], "ink", 14),
    ];
  return [
    shape([[276, 380, 240, 372, 222, 420, 236, 486, 276, 508, 316, 500, 316, 390]], skin), shape([[726, 380, 762, 372, 780, 420, 766, 486, 726, 508, 688, 500, 688, 390]], skin),
    stroke([[262, 414, 252, 440, 268, 468], [740, 414, 750, 440, 734, 468]], shade, 10),
    shape([HEAD], skin),
    shape([oval(362, 508, 56, 34, 10)], lip, { line: undefined, opacity: 0.28 }), shape([oval(640, 508, 56, 34, 10)], lip, { line: undefined, opacity: 0.28 }),
    ...(o.beard ? [shape([[306, 470, 340, 520, 400, 548, 452, 536, 500, 546, 548, 536, 600, 548, 660, 520, 700, 470, 694, 590, 630, 706, 500, 760, 372, 706, 314, 590]], hair)] : []),
    ...eye(402), ...eye(600),
    stroke([[338, 338, 392, 316, 452, 330], [548, 330, 608, 314, 664, 338]], hair, 24),
    stroke([[508, 410, 482, 490, 478, 516, 506, 528, 530, 520]], shade, 14),
    ...(o.mouth === "riso"
      ? [shape([[424, 574, 500, 588, 580, 574, 562, 630, 500, 654, 440, 630]], "#7A1F22", { w: 11 }), shape([[438, 579, 500, 591, 566, 579, 558, 600, 500, 610, 446, 600]], "#FFFFFF", { line: undefined })]
      : [
        shape([[436, 596, 476, 578, 502, 586, 528, 578, 568, 596, 536, 622, 500, 630, 466, 622]], lip, { line: undefined }),
        stroke([o.mouth === "sorriso" ? [416, 586, 456, 600, 502, 603, 548, 600, 588, 582] : [430, 598, 470, 598, 502, 602, 536, 598, 572, 598]], "ink", 11),
      ]),
  ];
};

const glasses = (kind: NonNullable<CharacterLook["glasses"]>): Part[] => {
  const lens = (x: number, d: 1 | -1): Line => kind === "redondo" ? oval(x, 420, 98, 94, 14)
    : kind === "quadrado" ? [x - 98, 346, x, 338, x + 98, 346, x + 102, 420, x + 84, 494, x, 504, x - 84, 494, x - 102, 420]
      : [x - d * 86, 372, x, 352, x + d * 92, 336, x + d * 132, 326, x + d * 108, 420, x + d * 70, 486, x, 500, x - d * 74, 474, x - d * 98, 420];
  return [
    shape([lens(396, -1), lens(606, 1)], "soft", { line: undefined, opacity: 0.24 }), shape([lens(396, -1), lens(606, 1)], "ink", { fill: undefined, w: 30 }),
    stroke([[490, 402, 501, 392, 512, 402]], "ink", 28), stroke([[298, 396, 262, 390], [704, 396, 740, 390]], "ink", 24),
    stroke([[344, 432, 384, 372], [556, 432, 596, 372]], "#FFFFFF", 12, { opacity: 0.8 }),
  ];
};

const hat = (kind: NonNullable<CharacterLook["hat"]>): Part[] => ({
  bone: [
    shape([[264, 276, 270, 120, 370, 10, 520, -20, 670, 20, 752, 130, 752, 280, 620, 246, 500, 238, 380, 246]], "main"),
    stroke([[506, -14, 520, 90, 512, 236]], "ink", 9), shape([oval(508, -22, 24, 13, 8)], "main"),
    shape([[300, 262, 400, 224, 520, 214, 660, 226, 800, 262, 930, 330, 912, 362, 760, 326, 600, 306, 440, 306, 330, 318]], "soft"),
  ],
  gorro: [
    shape([[272, 260, 270, 100, 370, -20, 510, -50, 650, -20, 740, 100, 740, 260]], "main"),
    shape([[250, 210, 380, 176, 508, 168, 640, 176, 764, 210, 772, 312, 640, 280, 508, 272, 380, 280, 246, 312]], "soft"),
    stroke([[330, 198, 328, 290], [418, 184, 416, 276], [508, 180, 508, 272], [600, 184, 602, 276], [688, 198, 692, 290]], "ink", 8),
  ],
  lenco: [
    shape([[268, 300, 258, 190, 350, 70, 510, 28, 660, 70, 752, 190, 742, 300, 630, 214, 508, 188, 386, 216]], "main"),
    shape([[740, 232, 850, 150, 900, 210, 800, 262, 890, 330, 830, 380, 738, 290]], "main"),
    shape([oval(390, 130, 20, 20, 8), oval(500, 90, 20, 20, 8), oval(610, 130, 20, 20, 8), oval(690, 200, 18, 18, 8), oval(326, 204, 18, 18, 8), oval(500, 158, 18, 18, 8)], "light", { line: undefined }),
  ],
} satisfies Record<string, Part[]>)[kind];

const BODY: Line = [70, 1420, 104, 1130, 190, 990, 330, 926, 430, 900, 570, 900, 670, 926, 810, 990, 896, 1130, 930, 1420];
const clothes = (o: CharacterLook): Part[] => {
  const skin = SKINS[o.skin];
  if (o.top === "gola") return [shape([BODY], "main"), shape([[392, 800, 500, 836, 608, 800, 628, 906, 500, 950, 372, 906]], "main"), stroke([[430, 836, 424, 912], [500, 850, 500, 932], [570, 836, 576, 912]], "ink", 7), stroke([[250, 1420, 262, 1180], [750, 1420, 738, 1180]], "ink", 11)];
  if (o.top === "camisa") return [
    shape([BODY], "light"), shape([[420, 880, 500, 1010, 580, 880]], skin, { sharp: true }), shape([[418, 850, 360, 912, 420, 1040, 500, 980]], "light", { sharp: true }), shape([[582, 850, 640, 912, 580, 1040, 500, 980]], "light", { sharp: true }),
    stroke([[500, 990, 500, 1420]], "ink", 9), shape([oval(526, 1090, 10, 10, 6), oval(526, 1200, 10, 10, 6)], "ink", { line: undefined }), stroke([[250, 1420, 262, 1180], [750, 1420, 738, 1180]], "ink", 11),
  ];
  if (o.top === "jaqueta") return [
    shape([[380, 900, 500, 960, 620, 900, 640, 1420, 360, 1420]], "light"), shape([[96, 1420, 112, 1130, 190, 990, 330, 926, 420, 880, 430, 1040, 452, 1420]], "main"), shape([[904, 1420, 888, 1130, 810, 990, 670, 926, 580, 880, 570, 1040, 548, 1420]], "main"),
    shape([[420, 862, 330, 924, 330, 1010, 400, 1000, 380, 1060, 456, 1190]], "soft", { sharp: true }), shape([[580, 862, 670, 924, 670, 1010, 600, 1000, 620, 1060, 544, 1190]], "soft", { sharp: true }), stroke([[238, 1420, 254, 1180], [762, 1420, 746, 1180]], "ink", 11),
  ];
  return [shape([BODY], skin), shape([[286, 936, 350, 920, 380, 1040, 500, 1090, 620, 1040, 650, 920, 714, 936, 760, 1130, 776, 1420, 224, 1420, 240, 1130]], "main"), stroke([[380, 960, 440, 980], [620, 960, 560, 980]], SKIN_SHADES[o.skin], 9)];
};

export function characterParts(o: CharacterLook): { tall: number; parts: Part[] } {
  const skin = SKINS[o.skin], hair = HAIR_COLORS[o.hairColor], light = HAIR_LIGHT[o.hairColor];
  return {
    tall: 1.33,
    parts: [
      ...BACK[o.hair](hair),
      ...(o.top === "gola" ? [] : clothes(o)),
      shape([[408, 640, 412, 780, 384, 890, 440, 946, 500, 962, 560, 946, 616, 890, 588, 780, 592, 640]], skin),
      shape([[412, 660, 500, 716, 588, 660, 588, 746, 500, 806, 412, 730]], SKIN_SHADES[o.skin], { line: undefined }),
      ...(o.top === "gola" ? clothes(o) : o.top === "camisa" ? clothes(o).slice(2, 4) : o.top === "jaqueta" ? clothes(o).slice(3, 5) : []),
      ...face(o),
      ...(o.hat === "bone" || o.hat === "gorro" ? FRONT[o.hair](hair, light).slice(0, 1) : FRONT[o.hair](hair, light)),
      ...(o.glasses ? glasses(o.glasses) : []), ...(o.hat ? hat(o.hat) : []),
      ...(o.earring ? [tube([238, 520, 214, 556, 238, 592, 262, 556, 240, 522], 14, "soft"), tube([764, 520, 740, 556, 764, 592, 788, 556, 766, 522], 14, "soft")] : []),
    ],
  };
}

/** Desenha o personagem num grupo. O rosto guarda a receita, para o editor trocar traços depois. */
export function drawCharacter(o: CharacterLook, box: Omit<Frame, "h">, look: IlloLook = {}): CanvasPathEl[] {
  const drawn = characterParts(o), at = headIndex(drawn.parts);
  return drawParts(drawn, box, look).map((el, i) => (i === at ? { ...el, person: o } : el));
}
const headIndex = (parts: readonly Part[]) => parts.findIndex(p => p.s[0] === HEAD);

/** Personagem de um grupo, ou nada quando o grupo é outro desenho. */
export const personOf = (els: readonly CanvasElement[]): (CanvasPathEl & { person: CharacterLook }) | undefined =>
  els.find((el): el is CanvasPathEl & { person: CharacterLook } => el.type === "path" && Boolean(el.person));

/** Troca traços do personagem no mesmo lugar e tamanho. As cores de roupa que a pessoa escolheu continuam. */
export function redrawCharacter(els: readonly CanvasElement[], next: CharacterLook): CanvasPathEl[] | null {
  const head = personOf(els);
  if (!head) return null;
  const old = characterParts(head.person), at = headIndex(old.parts), ref = drawParts(old, { x: 0, y: 0, w: 1000 })[at]!;
  // A caixa de cada parte tem 2 px de folga que não crescem com o desenho: sem descontar, cada troca encolheria um pouco.
  const k = (head.w - 4) / (ref.w - 4), flipX = Boolean(head.flipX), rx = (ref.x + 2) * k, w = 1000 * k;
  const box = { x: flipX ? head.x + head.w - 2 + rx - w : head.x + 2 - rx, y: head.y + 2 - (ref.y + 2) * k, w };
  const colors: Partial<Record<"main" | "soft" | "ink" | "light", CanvasColor>> = {};
  if (els.length === old.parts.length) old.parts.forEach((part, i) => {
    const el = els[i];
    if (el?.type !== "path") return;
    if (part.fill && !part.fill.startsWith("#") && el.fill) colors[part.fill as "main"] ??= el.fill;
    if (part.line && !part.line.startsWith("#")) colors[part.line as "ink"] ??= el.color;
  });
  const made = drawCharacter(next, box, { groupId: head.groupId, role: head.role, colors: Object.fromEntries(Object.entries(colors).filter(([, v]) => v)) as IlloLook["colors"] });
  return made.map((el, i) => ({
    ...el, ...(flipX ? { flipX: true, x: 2 * box.x + box.w - el.x - el.w } : {}),
    ...(el.person ? { id: head.id, ...(head.run ? { run: head.run } : {}) } : head.run ? { run: `${head.run}-${i}` } : {}),
  }));
}

/** Aplica a troca em todas as páginas em que o mesmo personagem aparece (as metades de uma emenda). */
export function changeCharacter<S extends { elements: CanvasElement[] }>(slides: S[], headId: string, next: CharacterLook): S[] {
  const head = slides.flatMap(s => s.elements).find(el => el.id === headId);
  if (!head) return slides;
  return slides.map(s => {
    const mine = s.elements.find(el => el.type === "path" && el.person && (el.id === headId || (head.run && el.run === head.run)));
    if (!mine?.groupId) return s;
    const group = s.elements.filter(el => el.groupId === mine.groupId), made = redrawCharacter(group, next);
    if (!made || group.some(el => el.locked)) return s;
    const start = s.elements.indexOf(group[0]!), rest = s.elements.filter(el => el.groupId !== mine.groupId);
    return { ...s, elements: [...rest.slice(0, start), ...made, ...rest.slice(start)] };
  });
}

/** O mesmo personagem no post inteiro: rosto igual em todas as páginas e mãos no mesmo tom de pele. */
export function sameCharacterEverywhere<S extends { elements: CanvasElement[] }>(slides: S[], headId: string): S[] {
  const all = slides.flatMap(s => s.elements), look = all.find((el): el is CanvasPathEl & { person: CharacterLook } => el.id === headId && el.type === "path" && Boolean(el.person))?.person;
  if (!look) return slides;
  const tones = new Map<string, CanvasColor>();
  for (const el of all) if (el.type === "path" && el.person && el.person.skin !== look.skin) {
    tones.set(SKINS[el.person.skin], SKINS[look.skin]);
    tones.set(SKIN_SHADES[el.person.skin], SKIN_SHADES[look.skin]);
  }
  return slides.map(s => {
    let elements = s.elements;
    for (const head of s.elements) {
      if (head.type !== "path" || !head.person || !head.groupId) continue;
      const group = elements.filter(el => el.groupId === head.groupId), made = group.some(el => el.locked) ? null : redrawCharacter(group, look);
      if (!made) continue;
      const start = elements.indexOf(group[0]!), rest = elements.filter(el => el.groupId !== head.groupId);
      elements = [...rest.slice(0, start), ...made, ...rest.slice(start)];
    }
    const faces = new Set(elements.flatMap(el => (el.type === "path" && el.person ? [el.groupId] : [])));
    return { ...s, elements: tones.size ? elements.map(el => (el.type !== "path" || el.locked || faces.has(el.groupId) ? el : { ...el, fill: tones.get(el.fill ?? "") ?? el.fill, color: tones.get(el.color) ?? el.color })) : elements };
  });
}

/** Gente pronta da biblioteca: ponto de partida para montar a sua. */
export const PEOPLE: ReadonlyArray<{ id: string; label: string; look: CharacterLook }> = [
  { id: "bone", label: "Pessoa de boné", look: { skin: 0, hairColor: 3, hair: "chanel", eyes: "lado", mouth: "serio", glasses: "redondo", hat: "bone", top: "gola", earring: true } },
  { id: "cachos", label: "Pessoa de cachos", look: { skin: 3, hairColor: 0, hair: "cacheado", eyes: "calmo", mouth: "riso", top: "jaqueta", earring: true } },
  { id: "barba", label: "Pessoa de barba e óculos", look: { skin: 1, hairColor: 1, hair: "curto", eyes: "lado", mouth: "sorriso", glasses: "quadrado", beard: true, top: "camisa" } },
  { id: "calma", label: "Pessoa de olhos fechados", look: { skin: 2, hairColor: 0, hair: "longo", eyes: "fechado", mouth: "sorriso", top: "regata", earring: true } },
  { id: "gola", label: "Pessoa de gola alta", look: { skin: 4, hairColor: 0, hair: "raspado", eyes: "calmo", mouth: "serio", beard: true, top: "gola" } },
  { id: "ruiva", label: "Pessoa de cabelo ondulado", look: { skin: 0, hairColor: 2, hair: "ondulado", eyes: "lado", mouth: "sorriso", glasses: "gatinho", top: "camisa", earring: true } },
  { id: "grisalha", label: "Pessoa grisalha de coque", look: { skin: 1, hairColor: 4, hair: "coque", eyes: "calmo", mouth: "sorriso", glasses: "redondo", top: "jaqueta" } },
  { id: "lenco", label: "Pessoa de lenço", look: { skin: 3, hairColor: 1, hair: "cacheado", eyes: "lado", mouth: "riso", hat: "lenco", top: "regata", earring: true } },
  { id: "gorro", label: "Pessoa de gorro", look: { skin: 2, hairColor: 0, hair: "curto", eyes: "calmo", mouth: "sorriso", hat: "gorro", top: "jaqueta" } },
];
