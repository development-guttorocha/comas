import { getRuntimeEnv, type RuntimeEnv } from "@/lib/admin/apiKeys";
import { IMAGE_ASPECTS, imageProviders, type ImageAspect } from "@/lib/ai/images";
import { askJson, connectedProviders, NO_AI } from "@/lib/ai/textModels";
import { createImage } from "./aiImages";
import { brandIntro, currentBrandVoice, type BrandVoice } from "./brandVoice";
import { blocksFromCanvas, CANVAS_SIZE, type StudioCanvas } from "./canvas";
import { closestPaletteId, compileFreePage, FREE_FONTS, FREE_OBJECTS, FREE_SHAPES, FREE_TEXT_STYLES, fulfillWish, type FreePage } from "./freeDesign";
import type { StudioAspect } from "./studioTypes";
import type { SocialPost, SocialTheme } from "./types";

/**
 * Post com desenho novo: a IA cria a ideia visual e posiciona cada camada, sem passar pelos modelos.
 * O resultado é uma página comum do editor (`freeDesign.ts`).
 */
export type NewDesignOutput = "carousel" | "single" | "story";
export const MAX_NEW_IMAGES = 3;

/** Pontos de partida diferentes a cada pedido, para dois posts não saírem com a mesma cara. */
export const DIRECTIONS = [
  "tipografia enorme que ocupa a página inteira, com uma palavra cortada pela borda",
  "objeto comum tirado do lugar, usado como metáfora do assunto",
  "documento do dia a dia (nota fiscal, bilhete, etiqueta, ficha) que conta o assunto",
  "diagrama ou mapa desenhado com formas simples, que explica sozinho",
  "grade rígida de cartaz suíço, com muito vazio e um único ponto de cor",
  "blocos de cor chapada que mudam de tamanho conforme o argumento avança",
  "comparação física de tamanho: o que importa é gigante, o que não importa é minúsculo",
  "página de revista com foto grande, título serifado e texto em coluna estreita",
  "uma única forma que se transforma de uma página para a outra",
  "colagem com recorte, fita e papel, meio torta de propósito",
  "interface conhecida (conversa, busca, lista de tarefas) usada como piada visual",
  "página quase vazia, com uma frase curta e um detalhe que muda o sentido dela",
  "números e escalas como protagonistas, desenhados e não só escritos",
  "letreiro ou embalagem popular brasileira, com cores fortes e letra encorpada",
] as const;

export function pickDirections(random: () => number = Math.random, n = 3): string[] {
  const pool = [...DIRECTIONS];
  return Array.from({ length: n }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]!);
}

const COUNT: Record<NewDesignOutput, string> = {
  carousel: "de 5 a 7 páginas: a primeira prende em um segundo, as do meio desenvolvem uma coisa por página, a última fecha com um convite",
  single: "exatamente 1 página que funciona sozinha",
  story: "exatamente 4 páginas verticais, com pouquíssimo texto cada",
};

export function newDesignPrompt(input: { idea: string; output: NewDesignOutput; aspect: StudioAspect; images: boolean; brand?: Pick<SocialTheme, "palette" | "fonts" | "useInPosts"> | null; directions: string[] }): string {
  const { width: W, height: H } = CANVAS_SIZE[input.aspect];
  const story = input.aspect === "story";
  const brand = input.brand?.useInPosts ? input.brand : null;
  const objects = FREE_OBJECTS.map(o => `${o.id} (${o.label})`).join("; ");
  return `Crie um post de Instagram ORIGINAL sobre a pauta abaixo: ${COUNT[input.output]}.
Você é quem desenha. Não há modelo pronto: invente a composição a partir de UMA ideia visual que só faria sentido para este assunto.

COMO PENSAR
1. Escreva em "ideia" a ideia visual em uma frase. Ela precisa ajudar a entender o assunto, e não enfeitar.
2. Se ajudar, parta de uma destas direções (ou de outra melhor): ${input.directions.map(d => `(${d})`).join(" ")}
3. Repita um elemento e a paleta em todas as páginas, mas mude a composição de cada uma: nada de título em cima e texto embaixo em todas.
4. Contraste de escala: o maior texto deve ter pelo menos 3 vezes o tamanho do menor. Vazio também é desenho.

PÁGINA
- ${W} de largura por ${H} de altura, em pixels, com a origem no canto de cima à esquerda.
- Textos entre x=72 e x=${W - 72}${story ? `, e entre y=240 e y=${H - 280} (o Instagram cobre o resto)` : ` e entre y=72 e y=${H - 120}`}. O pé da página fica livre: o editor põe ali o perfil e a numeração, então não escreva nenhum dos dois.
- Formas, imagens e objetos podem sangrar para fora da página e girar.
- Corpo de texto de 34 a 48 px; nada abaixo de 26. Título de 90 a 320 px. Cada página tem no máximo 45 palavras.
- "h" do texto precisa comportar todas as linhas (linhas × size × lineHeight). Textos não podem se sobrepor. Texto sobre imagem só com um painel (rect) entre os dois ou com "overlay" na imagem.
- Contraste forte entre texto e fundo.

CAMADAS, de trás para a frente, em "elements" (de 3 a 14 por página):
- {"type":"text","text","x","y","w","h","font","weight","size","color","align":"left|center|right","lineHeight","letterSpacing","upper":bool,"italic":bool,"rotation","style":"${FREE_TEXT_STYLES.join("|")}","fill":"#hex do papel, quando style não é plain","list":"check|dot|number (itens separados por \\n)"}
- {"type":"shape","shape":"${FREE_SHAPES.join("|")}","x","y","w","h","fill":"#hex ou transparent","radius","opacity","borderWidth","borderColor","rotation","shadow":"soft|hard"}
- {"type":"object","id","x","y","w","h","rotation"}: objeto recortado da biblioteca
- {"type":"icon","id":"nome do ícone Lucide","x","y","w","h","color"}
${input.images ? `- {"type":"image","prompt":"cena ou objeto, com estilo, luz e enquadramento, sem texto na imagem","cutout":true para objeto sem fundo ou false para foto,"x","y","w","h","radius","overlay":0 a 0.8,"tone":"bw" opcional}: a imagem é criada depois. Use no máximo ${input.output === "single" ? 1 : MAX_NEW_IMAGES} no post inteiro, só onde ela é a ideia.` : "- Não há criação de imagem neste espaço: resolva com tipografia, formas e objetos da biblioteca."}
Grife uma palavra com ==palavra== quando fizer sentido.

FONTES (Google Fonts, no máximo duas por post, só desta lista): ${FREE_FONTS.join(", ")}.
OBJETOS DA BIBLIOTECA: ${objects}.
${brand?.palette ? `\nMARCA: use estas cores como base: fundo ${brand.palette.background}, texto ${brand.palette.primary}, destaque ${brand.palette.accent}, apoio ${brand.palette.accentSoft}. Pode usar tons claros e escuros delas.${brand.fonts?.title?.family ? ` Fontes da marca, se estiverem na lista: ${brand.fonts.title.family} e ${brand.fonts.body?.family ?? brand.fonts.title.family}.` : ""}\n` : "\nPALETA: de 3 a 4 cores escolhidas para este assunto. Fuja do óbvio: nada de gradiente roxo, fundo azul-escuro de tecnologia ou bege com terracota por padrão.\n"}
TEXTO: português do Brasil, com acentos. Frases curtas e concretas, de gente. Não invente dado, preço, depoimento, nome ou data. Sem emoji. Sem travessão.

Responda só com este JSON:
{"ideia":"...","title":"título interno, até 60 letras","caption":"legenda pronta, com gancho na primeira linha e de 3 a 5 hashtags no fim","pages":[{"background":"#hex","elements":[...]}]}

PAUTA:
"""
${input.idea.trim()}
"""`;
}

function system(voice: BrandVoice): string {
  const who = voice.legacy
    ? "Você é diretor de arte e redator do perfil @textoemciclo, da professora de redação Renata Romero, voltado a vestibulandos. O tom é próximo, claro e sem formalidade vazia."
    : brandIntro(voice, "diretor de arte e redator");
  return `${who}\n\nVocê pensa como designer de cartaz: uma ideia por peça, hierarquia evidente, composição ousada e legível no celular.`;
}

/** Proporção de criação mais próxima da moldura em que a imagem entra. */
export function nearestAspect(ratio: number): ImageAspect {
  const value = (a: ImageAspect) => { const [w, h] = a.split(":").map(Number) as [number, number]; return w / h; };
  return IMAGE_ASPECTS.reduce((best, a) => (Math.abs(Math.log(value(a) / ratio)) < Math.abs(Math.log(value(best) / ratio)) ? a : best));
}

/** Cria as imagens pedidas pelas páginas, ao mesmo tempo. O que falha não derruba o post. */
export async function fulfillPages(ws: string, env: RuntimeEnv, pages: FreePage[], timeoutMs: number): Promise<{ slides: FreePage["slide"][]; failed: string | null }> {
  const slides = pages.map(p => p.slide);
  const jobs = pages.flatMap((p, page) => p.wishes.map(wish => ({ page, wish })));
  let failed: string | null = null;
  const made = await Promise.all(jobs.map(async ({ wish }, i) => {
    if (i >= MAX_NEW_IMAGES || !imageProviders(env).length) return null;
    try {
      return await createImage(ws, env, { prompt: wish.prompt, aspect: nearestAspect(wish.ratio), transparent: wish.cutout }, { timeoutMs });
    } catch (error) {
      failed ??= error instanceof Error ? error.message : "A imagem não ficou pronta.";
      return null;
    }
  }));
  jobs.forEach(({ page, wish }, i) => { slides[page] = fulfillWish(slides[page]!, wish, made[i]?.url ?? null, made[i]?.opaque); });
  return { slides, failed };
}

export async function generateNewDesign(ws: string, input: { idea: string; output?: NewDesignOutput; brand?: SocialTheme | null }): Promise<{ post: SocialPost; notice?: string }> {
  const env = await getRuntimeEnv(ws);
  if (!connectedProviders(env).length) throw new Error(NO_AI);
  const output = input.output ?? "carousel";
  const aspect: StudioAspect = output === "story" ? "story" : "carousel";
  const started = Date.now();
  const voice = await currentBrandVoice();
  const answer = await askJson(env, {
    system: system(voice),
    prompt: newDesignPrompt({ idea: input.idea, output, aspect, images: imageProviders(env).length > 0, brand: input.brand, directions: pickDirections() }),
    top: true,
    timeoutMs: 170_000,
  });
  const raw = Array.isArray(answer.pages) ? answer.pages.slice(0, output === "single" ? 1 : output === "story" ? 6 : 10) : [];
  const pages = raw.map(page => compileFreePage(page, { aspect })).filter(p => p.slide.elements.some(el => el.type === "text" && el.role !== "chrome"));
  if (!pages.length) throw new Error("A IA não devolveu páginas que o editor consiga abrir. Tente de novo.");
  const { slides, failed } = await fulfillPages(ws, env, pages, Math.max(20_000, 280_000 - (Date.now() - started)));
  const canvas: StudioCanvas = { version: 1, paletteId: closestPaletteId(slides), slides };
  const now = new Date().toISOString();
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  return {
    post: {
      id: `studio_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: text(answer.title, 72) || "Post com desenho novo",
      format: "studio_doc",
      status: "draft_ai",
      slides: [],
      studioDoc: { artDirection: "editorial", aspect, blocks: blocksFromCanvas(canvas), canvas },
      caption: text(answer.caption, 2200),
      sourceIdea: input.idea.trim(),
      createdAt: now,
      updatedAt: now,
    },
    ...(failed ? { notice: `O post ficou pronto, mas uma imagem não: ${failed}` } : {}),
  };
}
