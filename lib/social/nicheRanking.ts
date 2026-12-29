import type { StyleFamily } from "./canvas";
import { familyTemplates, PACK_FAMILIES } from "./familyPreview";
import { nicheById, templateForNiche, type NicheKit } from "./niches";
import type { StarterTemplate, TemplateFormatKind } from "./starterTemplates";

/**
 * Os pacotes que melhor servem a cada nicho, do mais ao menos indicado. Curadoria feita olhando as capas de
 * todos os pacotes em cada nicho: vêm antes os que mostram foto ou objeto do tema e têm o tom da profissão.
 * O que não está na lista continua disponível, depois. Pacote novo: ponha aqui nos nichos em que ele brilha.
 */
const BEST_PACKS: Record<string, readonly StyleFamily[]> = {
  creator: ["figura", "metafora", "gente", "interf", "traco", "entre", "mural", "cena", "ideia", "ordem"],
  contabilidade: ["metafora", "ideia", "tiragem", "ensaio", "entre", "interf", "traco", "revista", "figura", "gente"],
  idiomas: ["traco", "letra", "interf", "metafora", "figura", "rasgo", "mural", "entre", "ideia", "mesa"],
  estetica: ["entre", "ensaio", "respiro", "revista", "figura", "interf", "cena", "traco", "metafora", "tiragem"],
  psicologia: ["dentro", "interf", "entre", "traco", "metafora", "ideia", "respiro", "figura", "cena", "letra"],
  nutricao: ["cena", "entre", "ensaio", "respiro", "figura", "traco", "tiragem", "revista", "mesa", "mural"],
  arquitetura: ["cena", "entre", "respiro", "revista", "tiragem", "metafora", "ensaio", "mural", "mesa", "dentro"],
  advocacia: ["ensaio", "entre", "metafora", "revista", "tiragem", "respiro", "traco", "cena", "ideia", "figura"],
  fitness: ["revista", "ordem", "traco", "metafora", "tiragem", "cena", "figura", "interf", "ensaio", "entre"],
  confeitaria: ["entre", "figura", "traco", "ensaio", "tiragem", "revista", "metafora", "cena", "respiro", "mesa"],
  moda: ["revista", "entre", "interf", "figura", "traco", "cena", "respiro", "metafora", "tiragem", "ensaio"],
  pet: ["cena", "traco", "figura", "entre", "letra", "ensaio", "respiro", "metafora", "mesa", "revista"],
  enem: ["letra", "traco", "interf", "rasgo", "figura", "metafora", "ideia", "mural", "entre", "colagem"],
  exatas: ["ideia", "letra", "rasgo", "metafora", "traco", "mural", "gente", "tiragem", "figura", "colagem"],
  concursos: ["ideia", "metafora", "letra", "rasgo", "interf", "traco", "figura", "mural", "entre", "ordem"],
  reforco: ["letra", "traco", "rasgo", "mesa", "figura", "ideia", "mural", "costura", "numerada", "setenta"],
  manifesto: ["ordem", "tiragem", "ideia", "interf", "metafora", "traco", "rasgo", "gente", "letra", "mural"],
  cursos: ["metafora", "figura", "mural", "traco", "interf", "entre", "gente", "letra", "ideia", "rasgo"],
};

/** O nicho da lista que orienta a ordem: o próprio, ou o mais parecido quando ele foi criado com IA. */
const guideOf = (kit: NicheKit | null | undefined): string =>
  !kit ? "" : BEST_PACKS[kit.id] ? kit.id : !nicheById(kit.id) && kit.photosFrom && BEST_PACKS[kit.photosFrom] ? kit.photosFrom : "";

/** Pacotes indicados para o nicho e os demais, na ordem de mostrar. Sem nicho certo, nada é indicado e a ordem é a da biblioteca. */
export function rankPacks(kit: NicheKit | null | undefined): { best: readonly StyleFamily[]; others: readonly StyleFamily[] } {
  const best = BEST_PACKS[guideOf(kit)] ?? [];
  return { best, others: PACK_FAMILIES.filter(f => !best.includes(f)) };
}

/** Modelos de um pacote num formato, começando pelos que foram desenhados para o nicho. */
export function rankTemplates(family: StyleFamily, format: TemplateFormatKind, kit: NicheKit | null | undefined): StarterTemplate[] {
  const guide = guideOf(kit);
  const list = familyTemplates(family).filter(t => t.format === format);
  return guide ? [...list.filter(t => t.madeFor === guide), ...list.filter(t => t.madeFor !== guide)] : list;
}

/** A frase que aparece na primeira página, para a seleção não repetir a mesma chamada lado a lado. */
function headline(template: StarterTemplate, kit: NicheKit): string {
  const props = templateForNiche(template, kit).blocks[0]?.props ?? {};
  return String(props.title ?? props.quote ?? "");
}

/**
 * Os melhores modelos para o nicho: um de cada pacote indicado, na ordem da curadoria, e só então o segundo
 * de cada um. Dentro do pacote vence o desenhado para o nicho e, depois, a chamada menos repetida.
 */
export function bestTemplates(kit: NicheKit | null | undefined, format: TemplateFormatKind, count: number): StarterTemplate[] {
  const guide = guideOf(kit);
  if (!kit || !guide) return [];
  const pools = rankPacks(kit).best.map(family => rankTemplates(family, format, kit).map(template => ({ template, text: headline(template, kit) }))).map(pool => ({ pool, shown: new Set<string>() }));
  const used = new Map<string, number>();
  const picks: StarterTemplate[] = [];
  while (picks.length < count && pools.some(p => p.pool.length)) {
    for (const { pool, shown } of pools) {
      if (picks.length >= count || !pool.length) continue;
      const cost = (c: (typeof pool)[number]) => (c.template.madeFor === guide ? 0 : 100) + (shown.has(c.text) ? 10 : 0) + (used.get(c.text) ?? 0);
      const pick = pool.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      pool.splice(pool.indexOf(pick), 1);
      used.set(pick.text, (used.get(pick.text) ?? 0) + 1);
      shown.add(pick.text);
      picks.push(pick.template);
    }
  }
  return picks;
}
