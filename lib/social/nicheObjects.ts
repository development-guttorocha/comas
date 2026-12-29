import type { VectorAsset } from "./vectorCatalog";

/**
 * Objetos de nicho em estilo adesivo recortado: a mesma peça serve a qualquer paleta, porque cada
 * parte aponta para um papel de cor (principal, clara, escura…), nunca para uma cor fixa.
 * São desenhados pela forma `sticker` (o id vai em `glyph`) e ocupam o lugar de uma foto vazia.
 */

/** a = cor principal, b = cor suave, c = cor escura, w = papel, s = sombra, h = brilho, l = traço escuro, k = traço claro. */
export type ObjectTone = "a" | "b" | "c" | "w" | "s" | "h" | "l" | "k";
export type ObjectPart = [tone: ObjectTone, d: string, strokeWidth?: number];
export type NicheObject = { id: string; label: string; keywords: string; parts: ObjectPart[] };

const n = (v: number) => Number(v.toFixed(1));
const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r);
const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${n(cx - rx)} ${cy} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
const rr = (x: number, y: number, w: number, h: number, r = 8) =>
  `M${x + r} ${y} h${w - 2 * r} q${r} 0 ${r} ${r} v${h - 2 * r} q0 ${r} ${-r} ${r} h${-(w - 2 * r)} q${-r} 0 ${-r} ${-r} v${-(h - 2 * r)} q0 ${-r} ${r} ${-r} Z`;

export const NICHE_OBJECTS: NicheObject[] = [
  {
    id: "camera", label: "Câmera", keywords: "foto camera bastidores creator conteudo imagem retrato",
    parts: [
      ["c", "M66 52 L76 34 H124 L134 52 Z"], ["a", rr(20, 50, 160, 108, 18)], ["s", "M20 128 H180 V140 q0 18 -18 18 H38 q-18 0 -18 -18 Z"],
      ["w", circle(100, 104, 42)], ["c", circle(100, 104, 34)], ["b", circle(100, 104, 21)], ["h", circle(90, 94, 8)], ["w", rr(144, 62, 22, 14, 5)], ["b", circle(40, 70, 7)],
    ],
  },
  {
    id: "celular", label: "Celular", keywords: "instagram post feed social midia celular aplicativo seguidores",
    parts: [
      ["c", rr(56, 14, 88, 172, 18)], ["b", rr(64, 24, 72, 152, 10)], ["w", rr(72, 48, 56, 54, 6)], ["a", "M100 90 C72 74 82 56 100 68 C118 56 128 74 100 90 Z"],
      ["w", rr(72, 112, 56, 9, 4)], ["w", rr(72, 128, 38, 9, 4)], ["a", rr(72, 146, 56, 18, 9)], ["c", rr(88, 28, 24, 7, 3)],
    ],
  },
  {
    id: "calculadora", label: "Calculadora", keywords: "contabilidade conta imposto calculo financas preco numeros",
    parts: [
      ["a", rr(44, 16, 112, 168, 16)], ["s", "M140 16 q16 0 16 16 V168 q0 16 -16 16 Z"], ["w", rr(58, 32, 84, 36, 7)], ["l", "M112 58 H130 M112 46 H130", 5],
      ...([0, 1, 2].flatMap(r => [0, 1, 2].map(k => [r === 2 && k === 2 ? "c" : "b", rr(58 + k * 30, 82 + r * 30, 24, 22, 6)] as ObjectPart))),
    ],
  },
  {
    id: "moedas", label: "Moedas", keywords: "dinheiro lucro economia caixa investimento reserva faturamento prejuizo",
    parts: [
      ...([0, 1, 2, 3].flatMap(i => [["c", `M24 ${150 - i * 20} v12 a42 15 0 0 0 84 0 v-12 Z`], ["b", ellipse(66, 150 - i * 20, 42, 15)]] as ObjectPart[])),
      ["l", "M52 90 H80", 5], ["a", circle(136, 116, 46)], ["b", circle(136, 116, 35)], ["l", "M148 102 C140 92 122 96 124 107 C126 118 150 114 149 126 C148 138 128 139 122 129 M136 90 V142", 6],
    ],
  },
  {
    id: "livro", label: "Livro", keywords: "leitura estudo aula curso repertorio redacao aprender literatura",
    parts: [
      ["c", "M22 44 Q62 30 100 50 Q138 30 178 44 V160 Q138 146 100 166 Q62 146 22 160 Z"], ["w", "M32 38 Q66 26 100 44 V156 Q66 138 32 148 Z"], ["w", "M168 38 Q134 26 100 44 V156 Q134 138 168 148 Z"],
      ["s", "M100 44 Q116 34 124 34 V142 Q112 144 100 156 Z"], ["l", "M46 62 Q66 56 86 66 M46 82 Q66 76 86 86 M46 102 Q66 96 86 106", 5], ["a", "M136 28 H156 V84 L146 74 L136 84 Z"],
    ],
  },
  {
    id: "fone", label: "Fone de ouvido", keywords: "musica ouvir ingles idioma podcast audio som playlist",
    parts: [
      ["c", "M28 118 C20 34 60 16 100 16 C140 16 180 34 172 118 L156 118 C162 52 134 32 100 32 C66 32 38 52 44 118 Z"], ["a", rr(18, 104, 42, 72, 19)], ["a", rr(140, 104, 42, 72, 19)],
      ["b", rr(46, 110, 18, 60, 9)], ["b", rr(136, 110, 18, 60, 9)], ["h", rr(26, 114, 7, 38, 3)], ["h", rr(148 + 18, 114, 7, 38, 3)],
    ],
  },
  {
    id: "fala", label: "Balões de conversa", keywords: "conversa idioma falar conversacao atendimento duvida pergunta sotaque",
    parts: [
      ["a", "M18 36 q0 -14 14 -14 h94 q14 0 14 14 v52 q0 14 -14 14 H70 L44 124 V102 H32 q-14 0 -14 -14 Z"], ["w", circle(52, 62, 8)], ["w", circle(79, 62, 8)], ["w", circle(106, 62, 8)],
      ["b", "M74 116 q0 -12 12 -12 h84 q12 0 12 12 v40 q0 12 -12 12 h-8 v18 L140 168 H86 q-12 0 -12 -12 Z"], ["l", "M92 128 H162 M92 146 H140", 6],
    ],
  },
  {
    id: "serum", label: "Sérum", keywords: "pele skincare dermato estetica serum rosto cuidado hidratacao",
    parts: [
      ["c", rr(84, 10, 32, 44, 14)], ["w", rr(74, 50, 52, 24, 6)], ["a", rr(52, 72, 96, 114, 18)], ["w", rr(64, 98, 72, 62, 5)], ["l", "M76 116 H124 M84 132 H116", 5],
      ["h", rr(60, 82, 8, 84, 4)], ["b", "M160 34 C174 52 176 62 164 66 C150 66 150 52 160 34 Z"],
    ],
  },
  {
    id: "creme", label: "Creme", keywords: "creme beleza estetica labio hidratante pote protetor",
    parts: [
      ["c", ellipse(66, 62, 50, 16)], ["b", "M16 62 v16 a50 16 0 0 0 100 0 v-16 a50 16 0 0 1 -100 0 Z"], ["a", "M34 104 H172 L164 168 Q162 182 148 182 H58 Q44 182 42 168 Z"], ["w", ellipse(103, 104, 69, 21)],
      ["b", ellipse(103, 104, 58, 15)], ["w", "M66 106 C72 84 92 98 98 84 C112 98 138 90 140 106 C126 114 80 114 66 106 Z"], ["w", rr(74, 138, 60, 26, 5)], ["l", "M86 151 H122", 5],
    ],
  },
  {
    id: "batom", label: "Batom", keywords: "maquiagem batom boca moda estilo makeup",
    parts: [
      ["a", "M76 78 V44 Q80 16 124 14 V78 Z"], ["h", "M84 74 V48 Q88 32 98 26 V74 Z"], ["w", rr(68, 76, 64, 34, 4)], ["s", rr(116, 76, 16, 34, 4)], ["c", rr(60, 108, 80, 78, 8)], ["b", "M60 130 H140 V140 H60 Z"],
    ],
  },
  {
    id: "coracao", label: "Coração", keywords: "terapia emocao acolhimento amor saude mental autoestima culpa sentir",
    parts: [
      ["a", "M100 176 C24 124 10 82 28 52 C46 24 84 28 100 60 C116 28 154 24 172 52 C190 82 176 124 100 176 Z"], ["s", "M172 52 C190 82 176 124 100 176 C150 126 166 92 158 38 Q166 42 172 52 Z"], ["h", "M44 62 C52 46 66 44 76 52 C62 56 52 68 50 84 C42 78 40 70 44 62 Z"],
      ["w", "M62 104 H84 L94 84 L108 124 L118 104 H138 V112 H124 L108 144 L93 104 L89 112 H62 Z"],
    ],
  },
  {
    id: "vaso", label: "Planta", keywords: "crescimento planta rotina calma natureza decoracao terapia processo",
    parts: [
      ["b", "M98 104 C40 108 22 76 26 40 C68 42 100 62 98 104 Z"], ["a", "M102 104 C104 52 134 24 176 24 C178 70 150 104 102 104 Z"], ["b", "M98 92 C74 62 82 28 102 10 C124 32 126 64 104 94 Z"], ["l", "M100 122 V60 M100 104 C120 78 136 62 152 46 M100 104 C78 86 62 72 48 60", 4],
      ["c", "M56 116 H144 L134 178 Q132 188 122 188 H78 Q68 188 66 178 Z"], ["w", rr(48, 110, 104, 22, 6)],
    ],
  },
  {
    id: "maca", label: "Maçã", keywords: "nutricao alimentacao fruta saude dieta comer nutricionista fome",
    parts: [
      ["a", "M100 62 C76 40 24 48 26 104 C28 154 62 188 84 184 C94 182 106 182 116 184 C138 188 172 154 174 104 C176 48 124 40 100 62 Z"], ["s", "M150 54 C166 64 175 80 174 104 C172 154 138 188 116 184 C150 164 164 112 150 54 Z"],
      ["h", "M44 92 C46 76 56 68 68 66 C58 80 54 92 54 112 C46 110 43 102 44 92 Z"], ["l", "M100 64 C98 46 102 32 112 20", 7], ["b", "M110 42 C120 16 146 14 164 20 C158 44 134 54 110 42 Z"],
    ],
  },
  {
    id: "salada", label: "Prato colorido", keywords: "salada almoco prato refeicao marmita cozinha vegetais",
    parts: [
      ["b", "M36 98 C22 66 52 44 72 58 C74 28 116 22 124 48 C152 36 180 62 164 98 Z"], ["a", circle(74, 84, 20)], ["a", circle(140, 82, 16)], ["w", ellipse(108, 80, 20, 15)], ["a", circle(108, 80, 8)],
      ["c", "M18 96 H182 C180 146 148 176 100 176 C52 176 20 146 18 96 Z"], ["h", "M34 108 H48 C52 132 62 146 76 156 C52 148 38 130 34 108 Z"],
    ],
  },
  {
    id: "casa", label: "Casa", keywords: "arquitetura casa reforma imovel decoracao interiores projeto obra apartamento",
    parts: [
      ["w", "M40 92 L100 40 L160 92 V178 H40 Z"], ["s", "M128 66 L160 92 V178 H128 Z"], ["a", "M14 98 L100 22 L186 98 L174 112 L100 46 L26 112 Z"], ["c", rr(84, 118, 34, 60, 4)], ["b", rr(52, 108, 24, 24, 3)], ["b", rr(128, 108, 24, 24, 3)], ["l", "M64 108 V132 M52 120 H76 M140 108 V132 M128 120 H152", 3], ["b", circle(110, 150, 3.5)], ["c", rr(134, 36, 16, 26, 2)],
    ],
  },
  {
    id: "esquadro", label: "Esquadro e lápis", keywords: "arquiteta planta medida regua desenho design projeto",
    parts: [
      ["a", "M24 30 V178 H172 Z M56 108 L98 146 H56 Z"], ["l", "M24 60 H34 M24 82 H40 M24 104 H34 M24 126 H40 M24 148 H34 M60 178 V168 M86 178 V162 M112 178 V168 M138 178 V162", 4],
      ["b", "M84 62 L142 18 L164 46 L106 90 Z"], ["c", "M142 18 L152 10 Q160 6 166 14 L174 26 Q178 34 170 40 L164 46 Z"], ["w", "M84 62 L106 90 L66 98 Z"], ["c", "M74 80 L66 98 L82 95 Z"],
    ],
  },
  {
    id: "balanca", label: "Balança", keywords: "direito advogado justica lei contrato processo juridico direitos",
    parts: [
      ["c", rr(95, 28, 10, 140, 4)], ["c", "M62 184 Q64 164 100 164 Q136 164 138 184 Z"], ["c", rr(26, 44, 148, 9, 4)], ["a", circle(100, 28, 14)], ["l", "M42 52 L20 112 M42 52 L64 112 M158 52 L136 112 M158 52 L180 112", 4],
      ["a", "M10 112 H74 C72 134 58 142 42 142 C26 142 12 134 10 112 Z"], ["b", "M126 112 H190 C188 134 174 142 158 142 C142 142 128 134 126 112 Z"],
    ],
  },
  {
    id: "pasta", label: "Contrato", keywords: "contrato documento papel assinatura acordo clausula burocracia",
    parts: [
      ["w", "M42 16 H124 L160 52 V184 H42 Z"], ["b", "M124 16 L160 52 H124 Z"], ["l", "M60 70 H140 M60 88 H140 M60 106 H122", 5], ["l", "M60 150 C70 130 78 132 76 148 C84 138 92 138 94 148 C100 144 106 146 112 148", 5], ["a", circle(138, 150, 24)], ["w", "M138 136 L142 146 L153 147 L145 154 L148 165 L138 159 L128 165 L131 154 L123 147 L134 146 Z"],
    ],
  },
  {
    id: "halter", label: "Halter", keywords: "treino academia musculacao personal fitness forca exercicio",
    parts: [
      ["c", rr(52, 90, 96, 20, 4)], ["a", rr(30, 50, 30, 100, 11)], ["a", rr(140, 50, 30, 100, 11)], ["b", rr(12, 66, 20, 68, 9)], ["b", rr(168, 66, 20, 68, 9)], ["h", rr(37, 60, 7, 60, 3)], ["h", rr(147, 60, 7, 60, 3)], ["k", "M70 100 H130", 4],
    ],
  },
  {
    id: "garrafa", label: "Garrafa de água", keywords: "agua hidratacao habito rotina saude treino",
    parts: [
      ["c", rr(76, 12, 48, 30, 8)], ["w", "M72 42 H128 Q146 54 146 78 V170 Q146 188 128 188 H72 Q54 188 54 170 V78 Q54 54 72 42 Z"], ["b", "M54 96 Q76 84 100 96 T146 96 V170 Q146 188 128 188 H72 Q54 188 54 170 Z"], ["a", "M54 116 H146 V148 H54 Z"], ["w", "M88 122 L78 134 H88 L84 144 L98 130 H88 L92 122 Z"], ["h", rr(63, 70, 8, 100, 4)],
    ],
  },
  {
    id: "cupcake", label: "Cupcake", keywords: "doce confeitaria bolo sobremesa receita festa encomenda brigadeiro",
    parts: [
      ["b", "M52 112 C24 110 26 80 50 78 C46 52 74 42 88 52 C92 32 122 34 122 54 C146 46 162 66 152 80 C176 84 174 110 148 112 Z"], ["h", "M58 86 C64 72 78 66 90 68 C78 76 72 84 70 94 C62 96 57 92 58 86 Z"], ["a", circle(106, 34, 15)], ["l", "M110 22 C112 12 120 8 128 8", 4],
      ["c", "M46 108 H154 L140 178 Q138 186 130 186 H70 Q62 186 60 178 Z"], ["k", "M72 112 L80 184 M91 112 L94 184 M110 112 L107 184 M129 112 L121 184", 4], ["a", rr(80, 72, 14, 6, 3)], ["a", rr(120, 82, 14, 6, 3)], ["w", rr(98, 92, 14, 6, 3)],
    ],
  },
  {
    id: "batedor", label: "Fouet e tigela", keywords: "cozinha receita chef gastronomia massa ingrediente culinaria",
    parts: [
      ["l", "M92 104 C40 92 50 34 74 22 C104 22 124 74 92 104 M92 104 C62 82 62 42 74 22 C92 40 100 78 92 104", 5], ["c", "M88 100 L104 94 L132 154 L116 162 Z"], ["a", "M28 112 H178 C176 158 142 182 102 182 C62 182 30 158 28 112 Z"], ["b", "M20 106 q0 -8 8 -8 H178 q8 0 8 8 q0 10 -8 10 H28 q-8 0 -8 -10 Z"], ["h", "M44 124 H58 C62 146 72 158 88 168 C62 162 46 148 44 124 Z"],
    ],
  },
  {
    id: "cabide", label: "Cabide com blusa", keywords: "moda roupa estilo look imagem consultoria guarda-roupa",
    parts: [
      ["l", "M100 50 V38 C116 36 116 14 100 14 C90 14 86 22 88 28", 6], ["a", "M78 48 Q100 66 122 48 L172 76 L154 114 L138 106 V182 H62 V106 L46 114 L28 76 Z"], ["s", "M122 48 L172 76 L154 114 L138 106 V182 H118 Q130 110 114 56 Z"], ["b", "M78 48 Q100 66 122 48 L130 52 Q100 82 70 52 Z"], ["w", rr(76, 104, 22, 24, 3)],
    ],
  },
  {
    id: "bolsa", label: "Bolsa", keywords: "bolsa loja compra acessorio vendas vitrine",
    parts: [
      ["l", "M66 84 C62 20 138 20 134 84", 9], ["a", "M32 72 H168 L180 168 Q180 182 166 182 H34 Q20 182 20 168 Z"], ["s", "M150 72 H168 L180 168 Q180 182 166 182 H144 Z"], ["b", "M32 72 H168 L172 104 Q100 140 28 104 Z"], ["c", rr(88, 106, 24, 26, 6)], ["k", "M34 168 H164", 3],
    ],
  },
  {
    id: "patinha", label: "Pata", keywords: "pet cachorro gato veterinario animal tutor banho tosa",
    parts: [
      ["a", "M100 92 C132 92 158 128 152 154 C146 178 122 172 100 172 C78 172 54 178 48 154 C42 128 68 92 100 92 Z"], ["a", ellipse(44, 88, 17, 24)], ["a", ellipse(78, 48, 18, 27)], ["a", ellipse(122, 48, 18, 27)], ["a", ellipse(156, 88, 17, 24)], ["b", "M100 112 C118 112 134 134 130 148 C126 160 112 156 100 156 C88 156 74 160 70 148 C66 134 82 112 100 112 Z"], ["h", ellipse(74, 40, 5, 10)], ["h", ellipse(118, 40, 5, 10)],
    ],
  },
  {
    id: "osso", label: "Pote de ração", keywords: "racao cachorro alimentacao osso filhote gato",
    parts: [
      ["w", "M58 72 C38 80 26 62 38 50 C28 36 46 22 58 34 L138 50 C146 36 168 44 162 60 C176 70 166 90 148 84 Z"], ["b", "M34 104 C52 86 74 98 84 90 C98 80 118 98 132 92 C148 86 160 94 168 104 Z"], ["a", "M26 102 H174 L190 164 Q192 178 178 178 H22 Q8 178 10 164 Z"], ["w", "M100 160 C78 146 80 128 92 128 Q98 128 100 134 Q102 128 108 128 C120 128 122 146 100 160 Z"], ["h", "M36 112 H46 L36 162 H26 Z"],
    ],
  },
  {
    id: "dente", label: "Dente", keywords: "dentista odontologia sorriso dente clareamento aparelho",
    parts: [
      ["w", "M100 38 C78 14 28 18 28 72 C28 106 44 114 50 150 C54 180 62 188 72 184 C86 178 82 132 100 132 C118 132 114 178 128 184 C138 188 146 180 150 150 C156 114 172 106 172 72 C172 18 122 14 100 38 Z"], ["b", "M150 32 C164 40 172 54 172 72 C172 106 156 114 150 150 C146 180 138 188 128 184 C146 150 160 90 150 32 Z"], ["a", "M66 78 Q100 112 134 78 Q132 104 100 106 Q68 104 66 78 Z"], ["a", "M170 10 L175 24 L189 29 L175 34 L170 48 L165 34 L151 29 L165 24 Z"],
    ],
  },
  {
    id: "cafe", label: "Café", keywords: "cafe manha pausa rotina trabalho conversa cafeteria",
    parts: [
      ["b", "M54 60 H146 L134 178 Q132 188 122 188 H78 Q68 188 66 178 Z"], ["a", "M58 94 H142 L136 148 H64 Z"], ["w", circle(100, 121, 17)], ["c", "M46 42 H154 L150 64 H50 Z"], ["c", rr(58, 24, 84, 22, 7)], ["s", "M128 60 H146 L134 178 Q132 188 122 188 H112 Z"], ["l", "M92 121 H108 M100 113 V129", 4],
    ],
  },
  {
    id: "lapis", label: "Caderno e lápis", keywords: "caderno anotacao planejamento ideia escrever lista tarefa organizacao",
    parts: [
      ["c", rr(34, 20, 118, 160, 12)], ["w", rr(50, 20, 102, 160, 8)], ["l", "M70 56 H134 M70 78 H134 M70 100 H118", 5], ["b", rr(26, 40, 24, 9, 4)], ["b", rr(26, 72, 24, 9, 4)], ["b", rr(26, 104, 24, 9, 4)], ["b", rr(26, 136, 24, 9, 4)], ["a", "M112 142 L166 74 L186 90 L132 158 Z"], ["w", "M112 142 L132 158 L104 170 Z"], ["c", "M108 156 L104 170 L117 164 Z"], ["c", "M166 74 L172 66 Q178 60 185 66 L191 71 Q196 77 191 83 L186 90 Z"],
    ],
  },
  {
    id: "presente", label: "Presente", keywords: "presente promocao oferta natal lancamento brinde sorteio desconto",
    parts: [
      ["a", rr(30, 84, 140, 100, 8)], ["b", rr(20, 62, 160, 34, 6)], ["c", "M88 62 H112 V184 H88 Z"], ["c", "M100 62 C60 66 42 40 58 26 C76 14 96 40 100 62 C104 40 124 14 142 26 C158 40 140 66 100 62 Z"], ["b", "M88 52 C72 50 62 42 68 36 C76 32 84 42 88 52 Z"], ["b", "M112 52 C128 50 138 42 132 36 C124 32 116 42 112 52 Z"],
    ],
  },
  {
    id: "punho", label: "Punho erguido", keywords: "luta manifesto protesto forca uniao sindicato greve resistencia",
    parts: [
      ["b", "M70 112 L74 186 H132 L136 112 Z"], ["c", rr(66, 166, 74, 22, 6)], ["a", rr(52, 34, 26, 60, 12)], ["a", rr(78, 24, 26, 66, 12)], ["a", rr(104, 28, 26, 62, 12)], ["a", rr(130, 40, 24, 54, 11)],
      ["a", "M52 80 H154 V112 q0 26 -28 26 H80 q-28 0 -28 -26 Z"], ["b", "M50 96 q30 -16 66 -4 q14 6 6 18 q-6 8 -20 4 q-24 -6 -50 10 Z"], ["l", "M78 40 V84 M104 34 V84 M130 44 V84", 4],
    ],
  },
  {
    id: "megafone", label: "Megafone", keywords: "voz protesto anuncio chamada convocacao manifesto ato assembleia",
    parts: [
      ["c", "M66 118 L82 170 H104 L92 118 Z"], ["b", rr(24, 78, 52, 48, 12)], ["a", "M72 78 L150 36 V166 L72 126 Z"], ["w", ellipse(152, 101, 15, 66)], ["c", ellipse(152, 101, 8, 44)], ["l", "M176 70 L192 58 M180 101 H198 M176 132 L192 144", 6],
    ],
  },
  {
    id: "corrente", label: "Corrente partida", keywords: "liberdade trabalho direito escravidao romper jornada",
    parts: [
      ["a", "M20 74 q0 -26 26 -26 H70 q26 0 26 26 V78 H78 V74 q0 -10 -10 -10 H48 q-10 0 -10 10 V92 q0 10 10 10 H64 V120 H46 q-26 0 -26 -26 Z"],
      ["b", "M180 126 q0 26 -26 26 H130 q-26 0 -26 -26 V122 H122 V126 q0 10 10 10 H152 q10 0 10 -10 V108 q0 -10 -10 -10 H136 V80 H154 q26 0 26 26 Z"], ["l", "M100 84 L94 62 M112 88 L126 68 M88 112 L76 130 M102 116 L104 138", 6],
    ],
  },
  {
    id: "marmita", label: "Marmita", keywords: "comida almoco trabalho operario trabalhador fome refeicao cozinha",
    parts: [
      ["c", "M64 40 q0 -22 22 -22 h28 q22 0 22 22 v14 h-12 v-12 q0 -12 -12 -12 h-24 q-12 0 -12 12 v12 h-12 Z"], ["b", rr(40, 50, 120, 38, 10)], ["a", rr(36, 86, 128, 44, 8)], ["b", rr(36, 132, 128, 44, 12)], ["c", rr(28, 74, 14, 74, 5)], ["c", rr(158, 74, 14, 74, 5)], ["h", rr(52, 58, 40, 8, 4)],
    ],
  },
  {
    id: "rosa", label: "Rosa", keywords: "flor mulher feminismo amor afeto pao",
    parts: [
      ["l", "M100 96 V188", 8], ["b", "M100 150 q-44 -4 -48 -36 q38 -4 48 36 Z"], ["b", "M100 168 q40 -4 44 -32 q-34 -2 -44 32 Z"], ["a", "M54 46 q8 -26 46 -28 q38 2 46 28 q4 52 -46 62 q-50 -10 -46 -62 Z"], ["s", "M54 46 q20 34 46 34 q26 0 46 -34 q4 52 -46 62 q-50 -10 -46 -62 Z"], ["b", "M76 42 q24 -22 48 0 q-6 24 -24 26 q-18 -2 -24 -26 Z"], ["l", "M86 44 q14 -10 26 2 q-2 12 -12 12", 4],
    ],
  },
  {
    id: "tocha", label: "Tocha", keywords: "fogo chama luz luta memoria caminho",
    parts: [["c", "M82 108 H118 L108 188 H92 Z"], ["b", rr(70, 92, 60, 22, 7)], ["a", "M100 12 q38 32 34 60 q-4 24 -34 24 q-30 0 -34 -24 q-2 -18 14 -32 q2 14 10 16 q-2 -26 10 -44 Z"], ["b", "M102 50 q18 16 14 30 q-4 12 -16 12 q-14 0 -16 -14 q0 -8 8 -14 q2 6 6 6 q0 -12 4 -20 Z"]],
  },
  {
    id: "bandeira", label: "Bandeira", keywords: "marcha passeata ato movimento manifesto protesto",
    parts: [["c", rr(34, 14, 12, 174, 5)], ["a", "M46 26 q34 -18 64 0 q32 18 66 0 V112 q-34 18 -66 0 q-30 -18 -64 0 Z"], ["s", "M110 26 q32 18 66 0 V112 q-34 18 -66 0 Z"], ["b", circle(40, 14, 9)]],
  },
  {
    id: "trigo", label: "Trigo", keywords: "campo terra colheita agricultura alimento plantio pao reforma",
    parts: [["l", "M100 70 V188", 7], ...[0, 1, 2, 3].flatMap(k => [["a", `M98 ${70 + k * 24} q-34 -4 -38 -34 q32 2 38 34 Z`], ["b", `M102 ${70 + k * 24} q34 -4 38 -34 q-32 2 -38 34 Z`]] as ObjectPart[]), ["a", "M100 44 q-16 -18 0 -36 q16 18 0 36 Z"]],
  },
  {
    id: "onibus", label: "Ônibus", keywords: "transporte tarifa cidade passagem mobilidade catraca",
    parts: [["a", rr(18, 44, 164, 104, 16)], ["w", rr(30, 58, 34, 36, 5)], ["w", rr(70, 58, 34, 36, 5)], ["w", rr(110, 58, 26, 78, 5)], ["w", rr(144, 58, 30, 42, 5)], ["b", rr(18, 106, 86, 12, 4)], ["c", circle(56, 150, 18)], ["c", circle(146, 150, 18)], ["w", circle(56, 150, 7)], ["w", circle(146, 150, 7)]],
  },
];

const BY_ID = new Map(NICHE_OBJECTS.map(o => [o.id, o]));
export const nicheObjectById = (id: string | undefined): NicheObject | undefined => (id ? BY_ID.get(id.trim()) : undefined);

/** Objetos usados quando nada no texto indica um nicho: servem a qualquer assunto. */
const NEUTRAL = ["cafe", "lapis", "coracao", "celular", "fala", "camera"];

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Os objetos da página: os do nicho (`art`, ids separados por vírgula) ou os que combinam com o texto. */
export function objectsFor(art: string | undefined, text: string, count = 3): string[] {
  const chosen = (art ?? "").split(",").map(id => id.trim()).filter(id => BY_ID.has(id));
  if (!chosen.length) {
    const words = plain(text).split(/[^a-z0-9]+/).filter(w => w.length > 3);
    chosen.push(
      ...NICHE_OBJECTS.map(o => {
        const keys = plain(o.keywords).split(" ");
        // Palavra igual pesa mais que só a mesma raiz ("cuidar" e "cuidado").
        const score = words.reduce((acc, w) => acc + (keys.includes(w) ? 2 : w.length > 5 && keys.some(k => k.startsWith(w.slice(0, 5))) ? 1 : 0), 0);
        return { id: o.id, score };
      })
        .filter(o => o.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(o => o.id),
    );
    // Só completa com objetos neutros quando ninguém escolheu; escolhidos se repetem.
    const hash = [...text].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
    for (let i = 0; chosen.length < count && i < NEUTRAL.length; i++) {
      const id = NEUTRAL[(hash + i) % NEUTRAL.length]!;
      if (!chosen.includes(id)) chosen.push(id);
    }
  }
  return Array.from({ length: count }, (_, i) => chosen[i % chosen.length]!);
}

/** O objeto no formato das ilustrações em traço, para os pacotes que já desenham ilustrações. */
export function objectAsIllustration(id: string | undefined): VectorAsset | undefined {
  const o = nicheObjectById(id);
  if (!o) return undefined;
  const of = (...tones: ObjectTone[]) => o.parts.filter(p => tones.includes(p[0])).map(p => p[1]);
  return {
    id: `obj-${o.id}`,
    kind: "illustration",
    label: o.label,
    keywords: o.keywords,
    group: "Nichos",
    viewBox: "0 0 200 200",
    paths: of("b", "c", "w", "l"),
    accentPaths: of("a"),
    strokeWidth: 5,
    fillMode: "stroke",
  };
}

/** Objetos que também existem como foto (`public/studio-resources/objetos/<id>.webp`), usados no pacote Ensaio. */
export const OBJECT_PHOTOS = [
  "camera", "celular", "calculadora", "moedas", "livro", "fone", "fala", "serum", "creme", "batom", "coracao",
  "vaso", "maca", "salada", "casa", "esquadro", "balanca", "pasta", "halter", "garrafa", "cupcake", "batedor",
  "cabide", "bolsa", "patinha", "osso", "dente", "cafe", "lapis", "presente", "oculos", "clipe", "tacha",
  "punho", "megafone", "corrente", "marmita", "rosa", "tocha", "bandeira", "trigo", "onibus",
] as const;
