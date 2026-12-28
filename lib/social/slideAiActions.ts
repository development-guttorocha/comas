import type { SocialTheme } from "./types";

export type SlideAiAction = { title: string; desc: string; prompt: string };

/** Nome da marca para usar em frases, ou "da marca" enquanto o espaço não preencheu o dele. */
function brandOf(theme: Pick<SocialTheme, "brandName">): string {
  const name = theme.brandName.trim();
  return name && name !== "Sua marca" ? `de ${name}` : "da marca";
}

/** Pedidos prontos da Ajuda IA. Servem a qualquer nicho: quem dá o tom é a marca do espaço. */
export function slideAiActions(theme: Pick<SocialTheme, "brandName">): SlideAiAction[] {
  const brand = brandOf(theme);
  return [
    {
      title: "Deixar mais curto",
      desc: "Enxuga as frases para caber melhor e ler rápido",
      prompt: "Deixe o texto mais curto, direto e escaneável, sem perder a precisão.",
    },
    {
      title: `Mais com a voz ${brand}`,
      desc: "Aproxima o texto do jeito de falar da sua marca",
      prompt: `Reescreva aproximando o texto da voz ${brand}: natural, próximo de quem lê e fiel ao tom da marca, sem exagero.`,
    },
    {
      title: "Dar um exemplo concreto",
      desc: "Troca a explicação geral por uma situação real",
      prompt: "Traga um exemplo concreto do dia a dia do público da marca, sem inventar dados, nomes ou resultados.",
    },
    {
      title: "Destacar palavra importante",
      desc: "Marca o termo principal com a cor de destaque",
      prompt: "Mantenha o texto quase idêntico, mas envolva 1 ou 2 expressões mais fortes com ==duplo igual== para grifar.",
    },
  ];
}
