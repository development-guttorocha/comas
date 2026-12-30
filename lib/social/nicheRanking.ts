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
  creator: ["achado", "figura", "tecla", "natureza", "prazer", "dia", "metafora", "voz", "gente", "preco"],
  contabilidade: ["metafora", "achado", "natureza", "ideia", "prazer", "tecla", "tiragem", "ensaio", "entre", "interf"],
  idiomas: ["traco", "prazer", "letra", "tecla", "achado", "interf", "metafora", "natureza", "voz", "dia"],
  estetica: ["entre", "dia", "ensaio", "preco", "respiro", "prazer", "achado", "tecla", "natureza", "revista"],
  psicologia: ["dentro", "interf", "natureza", "prazer", "entre", "achado", "tecla", "dia", "traco", "metafora"],
  nutricao: ["cena", "entre", "dia", "ensaio", "respiro", "achado", "tecla", "prazer", "natureza", "figura"],
  arquitetura: ["cena", "entre", "respiro", "revista", "achado", "dia", "prazer", "natureza", "tiragem", "tecla"],
  advocacia: ["ensaio", "natureza", "achado", "entre", "metafora", "revista", "prazer", "tiragem", "respiro", "tecla"],
  fitness: ["revista", "ordem", "voz", "traco", "achado", "tecla", "preco", "prazer", "natureza", "dia"],
  confeitaria: ["entre", "preco", "figura", "tecla", "dia", "prazer", "achado", "traco", "ensaio", "natureza"],
  moda: ["revista", "dia", "entre", "preco", "interf", "achado", "tecla", "figura", "prazer", "natureza"],
  pet: ["cena", "tecla", "prazer", "dia", "preco", "achado", "traco", "figura", "entre", "natureza"],
  enem: ["letra", "traco", "interf", "achado", "tecla", "rasgo", "natureza", "voz", "prazer", "figura"],
  exatas: ["ideia", "letra", "natureza", "achado", "rasgo", "prazer", "tecla", "metafora", "traco", "mural"],
  concursos: ["ideia", "natureza", "achado", "tecla", "metafora", "letra", "rasgo", "interf", "prazer", "voz"],
  reforco: ["letra", "prazer", "traco", "rasgo", "tecla", "achado", "mesa", "figura", "natureza", "ideia"],
  manifesto: ["ordem", "tiragem", "voz", "natureza", "achado", "ideia", "interf", "metafora", "tecla", "prazer"],
  cursos: ["metafora", "achado", "prazer", "natureza", "tecla", "figura", "preco", "mural", "traco", "voz"],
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
