import { NICHES } from "./niches";

/** Palavras que entregam o nicho no texto de um site. Raízes, sem acento. Ids que ainda não têm nicho são ignorados. */
const WORDS: Record<string, string[]> = {
  creator: ["creator", "influenc", "social media", "criador de conteudo", "criadora de conteudo", "youtube", "marketing digital"],
  contabilidade: ["contab", "contador", "imposto", "mei ", "financ", "tribut", "investiment"],
  idiomas: ["ingles", "espanhol", "idioma", "frances", "english"],
  educacao: ["professor", "aula", "escola", "redacao", "vestibular", "enem"],
  estetica: ["estetic", "beleza", "manicure", "unhas", "sobrancelh", "cilios", "maquiag", "skincare", "salao", "cabel"],
  psicologia: ["psicolog", "terapia", "terapeut", "saude mental", "ansiedade", "psicanal"],
  nutricao: ["nutri", "dieta", "alimentacao", "emagrec"],
  arquitetura: ["arquitet", "interiores", "reforma", "decoracao", "engenharia civil"],
  advocacia: ["advoga", "advocacia", "juridic", "direito", "processo judicial"],
  fitness: ["personal", "treino", "academia", "pilates", "fitness", "crossfit", "musculacao", "yoga"],
  confeitaria: ["confeit", "bolo", "doces", "brigadeiro", "padaria", "chocolate", "restaurante", "receita"],
  moda: ["moda", "roupa", "boutique", "brecho", "look", "vestido", "acessorio", "loja"],
  manifesto: ["sindicat", "coletivo", "movimento social", "militan", "ativis", "feminis", "antirracis", "direitos humanos", "greve", "reforma agraria", "mandato"],
  pet: ["pet", "cachorro", "gato", "veterin", "caes", "adestra"],
};
const plain = (s: string) => ` ${s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;

/** O nicho da lista que mais combina com o texto, ou null quando não dá para dizer. */
export function guessNiche(text: string): string | null {
  const hay = plain(text);
  let best: { id: string; score: number } | null = null;
  for (const { id } of NICHES) {
    const score = (WORDS[id] ?? []).reduce((acc, w) => acc + Math.min(4, hay.split(` ${w}`).length - 1), 0);
    if (score > (best?.score ?? 1)) best = { id, score };
  }
  return best?.id ?? null;
}
