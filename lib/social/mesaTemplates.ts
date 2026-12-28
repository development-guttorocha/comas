import { nicheById, templateForNiche } from "./niches";
import type { StarterTemplate, TemplateCategory, TemplateFormatKind } from "./starterTemplates";
import type { StudioBlockJson } from "./studioTypes";

/**
 * Modelos da Mesa Criativa. Cada um define só a sequência de composições; os textos, as cores, as
 * fontes e os objetos vêm do nicho com que ele aparece na biblioteca (e de qualquer outro escolhido).
 */

type Page = "cover" | "step" | "compare" | "list" | "quote" | "image" | "cta";

/** Campos preenchidos com um marcador: `templateForNiche` troca pelo texto do nicho. */
function page(kind: Page, n: number): StudioBlockJson {
  const x = "…";
  switch (kind) {
    case "cover": return { type: "socialCover", props: { eyebrow: x, title: x, subtitle: x, cta: "" } };
    case "step": return { type: "socialStep", props: { stepNumber: String(n).padStart(2, "0"), eyebrow: "", title: x, body: x, tip: x } };
    case "compare": return { type: "socialBeforeAfter", props: { eyebrow: x, title: x, wrongLabel: x, wrongText: x, rightLabel: x, rightText: x, note: x } };
    case "list": return { type: "socialChecklist", props: { eyebrow: x, title: x, itemsJson: "[]", footerNote: x } };
    case "quote": return { type: "socialQuote", props: { eyebrow: x, quote: x, author: x } };
    case "image": return { type: "socialImage", props: { eyebrow: x, title: x, caption: x, imageUrl: "" } };
    case "cta": return { type: "socialCta", props: { eyebrow: "", title: x, body: x, buttonLabel: x } };
  }
}

type Spec = [id: string, name: string, description: string, niche: string, category: TemplateCategory, pages: Array<[kind: Page, layout: string]>];

const CAROUSELS: Spec[] = [
  ["mesa-cracha-guia", "Crachá e passo a passo", "Crachá na capa, folha de caderno e fichário nos passos.", "creator", "metodo", [["cover", "mesa-cracha"], ["step", "mesa-caderneta"], ["step", "mesa-playlist"], ["step", "mesa-fichario"], ["cta", "mesa-pedestal"]]],
  ["mesa-pasta-contas", "Pasta aberta", "Papéis saindo da pasta, comparação em fichário e agenda.", "contabilidade", "correcao", [["cover", "mesa-pasta"], ["step", "mesa-notas"], ["compare", "mesa-fichario"], ["list", "mesa-agenda"], ["cta", "mesa-bolso"]]],
  ["mesa-playlist-aula", "Playlist da semana", "Player de música, círculo gigante e quatro caixas.", "idiomas", "metodo", [["cover", "mesa-playlist"], ["compare", "mesa-comanda"], ["step", "mesa-circulo"], ["list", "mesa-topicos"], ["cta", "mesa-letras"]]],
  ["mesa-revista-rotina", "Capa de revista", "Objeto gigante na capa, selo postal e lista em agenda.", "estetica", "checklist", [["cover", "mesa-capa-foto"], ["list", "mesa-agenda"], ["step", "mesa-caderneta"], ["quote", "mesa-selo"], ["cta", "mesa-cracha"]]],
  ["mesa-carta-conversa", "Carta aberta", "Envelope com carta, bloco de notas e frase em círculo.", "psicologia", "engajamento", [["cover", "mesa-envelope"], ["step", "mesa-notas"], ["compare", "mesa-topicos"], ["quote", "mesa-circulo"], ["cta", "mesa-polaroides"]]],
  ["mesa-feira-lista", "Lista de balcão", "Bolso costurado na capa, comanda e quatro caixas.", "nutricao", "checklist", [["cover", "mesa-bolso"], ["list", "mesa-comanda"], ["step", "mesa-pasta"], ["compare", "mesa-fichario"], ["cta", "mesa-circulo"]]],
  ["mesa-projeto-mural", "Mural de referências", "Polaroides, folha de caderno e pedestal.", "arquitetura", "bastidores", [["image", "mesa-polaroides"], ["step", "mesa-caderneta"], ["step", "mesa-circulo"], ["list", "mesa-topicos"], ["cta", "mesa-pedestal"]]],
  ["mesa-selo-guia", "Selo e contrato", "Selo picotado, fichário e lista em bloco de notas.", "advocacia", "repertorio", [["cover", "mesa-selo"], ["compare", "mesa-fichario"], ["list", "mesa-notas"], ["quote", "mesa-envelope"], ["cta", "mesa-cracha"]]],
  ["mesa-letras-treino", "Letras coladas", "Letras recortadas, comanda de treino e pedestal.", "fitness", "metodo", [["cover", "mesa-letras"], ["list", "mesa-comanda"], ["step", "mesa-playlist"], ["compare", "mesa-topicos"], ["cta", "mesa-bolso"]]],
  ["mesa-doce-pedestal", "Vitrine", "Objeto no pedestal, folha de receita e polaroides.", "confeitaria", "bastidores", [["cover", "mesa-pedestal"], ["step", "mesa-caderneta"], ["image", "mesa-polaroides"], ["list", "mesa-agenda"], ["cta", "mesa-letras"]]],
];
const SINGLES: Spec[] = [
  ["mesa-frase-selo", "Frase em selo", "Uma frase curta num selo postal.", "pet", "engajamento", [["quote", "mesa-selo"]]],
  ["mesa-frase-circulo", "Frase em círculo", "Uma frase grande no centro da página.", "moda", "engajamento", [["quote", "mesa-circulo"]]],
  ["mesa-frase-carta", "Frase no envelope", "Um lembrete saindo do envelope.", "psicologia", "engajamento", [["quote", "mesa-envelope"]]],
  ["mesa-lista-comanda", "Lista na comanda", "Checklist rápido como pedido de balcão.", "confeitaria", "checklist", [["list", "mesa-comanda"]]],
  ["mesa-lista-caixas", "Quatro caixas", "Quatro tópicos com um objeto em cada.", "nutricao", "checklist", [["list", "mesa-topicos"]]],
];
const STORIES: Spec[] = [
  ["story-mesa-cracha", "Story crachá", "Apresentação com crachá e cordão.", "moda", "bastidores", [["cover", "mesa-cracha"]]],
  ["story-mesa-notas", "Story bloco de notas", "Um passo escrito no app de notas.", "creator", "metodo", [["step", "mesa-notas"]]],
  ["story-mesa-player", "Story player", "O assunto do dia como música tocando.", "idiomas", "engajamento", [["cover", "mesa-playlist"]]],
  ["story-mesa-mural", "Story mural", "Foto do dia com polaroides.", "pet", "bastidores", [["image", "mesa-polaroides"]]],
  ["story-mesa-agenda", "Story agenda", "Lista do dia na agenda.", "fitness", "checklist", [["list", "mesa-agenda"]]],
];

const build = (format: TemplateFormatKind) => ([id, name, description, niche, category, pages]: Spec): StarterTemplate => {
  let step = 0;
  return templateForNiche(
    {
      id, name, description, format, category,
      aspect: format === "story" ? "story" : "carousel",
      family: "mesa",
      paletteId: "mesa_creator",
      layouts: pages.map(([, layout]) => layout),
      blocks: pages.map(([kind]) => page(kind, kind === "step" ? ++step : 0)),
    },
    nicheById(niche)!,
  );
};

/** Função porque `starterTemplates.ts` e este arquivo trocam tipos e a biblioteca é montada lá. */
export function mesaTemplates(): StarterTemplate[] {
  return [...CAROUSELS.map(build("carousel")), ...SINGLES.map(build("single")), ...STORIES.map(build("story"))];
}
