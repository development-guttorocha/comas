/*
 * POST: a história, os desenhos de página e os textos de cada nicho.
 * História: um castelo de cartas. Alto na capa, torto na página 2, no chão na 3, só a base na 4, de pé na última.
 * Cor com função: o vermelho só existe nas cartas e na palavra que importa. Quando tudo cai, a luz da página apaga.
 */
(() => {
  const { registrar, linha, titulo, leitura, botao, forma, objeto, assinatura, largura, FRACAS } = Motor;
  const TORRE = 0.872, CAIDAS = 1.548, SERIFA = { fonte: "cartaz", peso: 500, italico: true, espaco: -0.02 }, GIGANTE = { fonte: "cartaz", peso: 800, espaco: -0.035 };

  /** A palavra que vira imagem: longa, perto do fim, nunca artigo nem preposição. */
  function gigante(frase) {
    const p = frase.replace(/[.!?]$/, "").split(/\s+/); let melhor = 0, nota = -1;
    p.forEach((w, i) => { const n = FRACAS.test(w) ? 0 : Math.min(w.length, 9) + (i / p.length) * 4; if (n > nota) { nota = n; melhor = i; } });
    return { antes: p.slice(0, melhor).join(" "), forte: p[melhor], depois: p.slice(melhor + 1).join(" ") };
  }

  registrar("capa", {
    nome: "Palavra gigante", serve: ["capa", "fecho"],
    montar(c, a) {
      const q = a.formato === "quadrado", g = gigante(c.titulo), els = []; let topo = a.topo, parte = 0;
      if (g.antes) { const l = titulo("titulo", g.antes, { x: a.x, w: a.w, topo, alto: q ? 170 : 240 }, { ...SERIFA, max: q ? 104 : 122, linhas: g.antes.length > 26 ? 2 : 1 }); els.push(...l.els); parte = l.els.length; topo = l.fim + (q ? 26 : 38); }
      const f = linha("titulo", g.forte, { x: a.x - 40, w: a.w + 80, topo }, { ...GIGANTE, cor: "vivo", alto: q ? 190 : 250, max: 380 }); els.push({ ...f.el, parte: parte++ });
      let y = f.fim + (q ? 30 : 44);
      if (g.depois) { const d = linha("titulo", g.depois, { x: a.x, w: a.w * 0.4, topo: y }, { ...SERIFA, max: q ? 92 : 112 }); els.push({ ...d.el, parte: parte++ }); y = d.fim + 40; }
      const pe = a.base - 74, temBotao = Boolean(c.botao), lado = a.w * 0.4;
      const b = temBotao ? botao("botao", c.botao, { x: a.x, y: pe - 96, w: a.w }) : null;
      const s = leitura("texto", c.texto, { x: a.x, y: 0, w: lado, h: 420 }, { tamanho: q ? 38 : 42 }); s.y = Math.round((b ? b.y - 44 : pe) - s.h);
      // A torre ocupa o que sobrou à direita e cobre só o pé da palavra: ela participa da frase sem escondê-la.
      const chao = b ? b.y - 20 : a.H - (a.formato === "story" ? 300 : 40), alto = Math.min(chao - (f.base - f.tamanho * 0.1), a.formato === "story" ? 980 : 900), esq = a.x + lado - 6, w = Math.min(alto * TORRE, a.W * 0.68);
      return { fundo: "papel", elementos: [...els, objeto("cartas", c.objeto || "cartas", TORRE, { cx: b ? a.W - 30 - w * 0.47 : Math.max(a.W - 30 - w * 0.47, esq + w / 2), base: chao, w }, { cobre: "titulo" }), s, b, ...assinatura(a).slice(0, 1)] };
    },
  });

  registrar("torto", {
    nome: "Objeto inclinado", serve: ["passo", "capa"],
    montar(c, a) {
      const q = a.formato === "quadrado", t = titulo("titulo", c.titulo, { x: a.x, w: a.w, topo: a.topo, alto: q ? 250 : 340 }, { max: q ? 118 : 138, linhas: 3 });
      const s = leitura("texto", c.texto, { x: a.x, y: t.fim + (q ? 44 : 60), w: a.w * (q ? 0.42 : 0.8), h: q ? 420 : 260 }, { tamanho: q ? 40 : 44 });
      const de = q ? t.fim + 20 : s.y + s.h + 30, w = Math.min(((a.H - de) * TORRE) * 0.98, a.W * (q ? 0.62 : 0.74)), livre = a.x + a.w * 0.42 + 8;
      return { fundo: "claro", elementos: [...t.els, objeto("cartas", c.objeto || "cartas", TORRE, { cx: q ? livre + w / 2 : a.W * 0.6, base: a.H + 6, w }, { giro: 7 }), s, ...(a.formato === "story" ? [] : assinatura(a).slice(0, 1))] };
    },
  });

  registrar("queda", {
    nome: "Luz apagada", serve: ["passo", "fecho"],
    montar(c, a) {
      const q = a.formato === "quadrado", chao = a.base - (q ? 56 : 80);
      const t = titulo("titulo", c.titulo, { x: a.x, w: a.w, topo: a.topo, alto: q ? 260 : 400 }, { max: q ? 128 : 176, linhas: 3, cor: "legivel" });
      const s = leitura("texto", c.texto, { x: a.x, y: t.fim + (q ? 40 : 60), w: a.w * 0.86, h: 280 }, { tamanho: q ? 40 : 44, cor: "legivel" });
      // O objeto ocupa a altura que o texto deixou. Fixar a largura dele faria a carta cobrir a frase quando o título cresce.
      const w = Math.min((chao - (s.y + s.h) - 24) * CAIDAS, a.W * 1.04);
      return { fundo: "escuro", elementos: [...t.els, s, objeto("cartas", c.objeto || "caidas", CAIDAS, { cx: a.W * (q ? 0.6 : 0.52), base: chao, w }), ...assinatura(a, { cor: "legivel" })] };
    },
  });

  registrar("base", {
    nome: "Lista sobre a base", serve: ["lista"],
    montar(c, a) {
      const q = a.formato === "quadrado", itens = c.itens.split("\n").slice(0, 4), t = titulo("titulo", c.titulo, { x: a.x, w: a.w, topo: a.topo, alto: q ? 180 : 250 }, { max: q ? 104 : 124, linhas: 2 });
      const faixa = q ? 210 : 300, ini = t.fim + (q ? 44 : 64), fim = a.H - faixa - (q ? 30 : 50) - (a.formato === "story" ? 150 : 0), cada = Math.min((fim - ini) / itens.length, 190);
      const linhas = itens.flatMap((it, i) => {
        const y = ini + i * cada, el = leitura("itens", it, { x: a.x + 108, y: 0, w: a.w - 108, h: cada - 24 }, { tamanho: q ? 40 : 44, entrelinha: 1.24, parte: i }); el.y = Math.round(y + (cada - el.h) / 2);
        const n = linha("enfeite", String(i + 1), { x: a.x, w: 90, topo: 0 }, { ...SERIFA, cor: "vivo", max: 92 }), alt = n.base; n.el.y = Math.round(n.el.y + y + cada / 2 - alt / 2);
        return [forma(`fio${i}`, { x: a.x, y, w: a.w, h: 2 }, "tinta", { opacidade: 0.25 }), { ...n.el, nome: "numero", parte: i }, el];
      });
      // Só a fileira de baixo do castelo aparece: a imagem diz "base" junto com o texto.
      const w = Math.round((faixa * TORRE) / 0.345);
      return { fundo: "papel", elementos: [...t.els, ...linhas, { ...objeto("cartas", c.objeto || "cartas", w / faixa, { cx: a.W / 2 + w * 0.06, base: a.H - (a.formato === "story" ? 130 : 0), w }), corte: "baixo" }] };
    },
  });

  registrar("dois", {
    nome: "Caído e de pé", serve: ["comparar"],
    montar(c, a) {
      const q = a.formato === "quadrado", vao = 56, cw = (a.w - vao) / 2, meio = a.W / 2, t = titulo("titulo", c.titulo, { x: a.x, w: a.w, topo: a.topo, alto: q ? 170 : 250 }, { max: q ? 100 : 128, linhas: 2 });
      const col = (i, rotulo, texto) => {
        const x = i ? meio + vao / 2 : a.x, r = linha(`rotulo${i}`, rotulo, { x, w: cw, topo: 0 }, { ...SERIFA, max: 62, cor: "legivel" }), s = leitura(`lado${i}`, texto, { x, y: 0, w: cw, h: 300 }, { tamanho: q ? 38 : 42, entrelinha: 1.3, cor: "legivel" });
        return { r, s };
      };
      const A = col(0, c.rotulo0, c.lado0), B = col(1, c.rotulo1, c.lado1), pe = a.base - 80, hs = Math.max(A.s.h, B.s.h), yt = pe - hs, yr = yt - 78, topo = t.fim + 50, chao = yr - 40, alto = Math.min(chao - topo, 640), wT = Math.min(cw * 1.02, alto * TORRE);
      for (const k of [A, B]) { k.r.el.y = Math.round(k.r.el.y + yr); k.s.y = Math.round(yt); }
      return { fundo: "papel", elementos: [
        forma("escuro", { x: 0, y: t.fim + 44, w: meio, h: a.H - t.fim }, "escuro"), ...t.els,
        objeto("caidas", "caidas", CAIDAS, { cx: a.x + cw / 2, base: chao, w: cw * 1.06 }), objeto("cartas", "cartas", TORRE, { cx: meio + (a.W - meio) / 2 + 14, base: chao, w: wT }),
        A.r.el, A.s, B.r.el, B.s, ...assinatura(a),
      ] };
    },
  });

  registrar("fecho", {
    nome: "De pé, com botão", serve: ["fecho", "capa"],
    montar(c, a) {
      const q = a.formato === "quadrado", b = c.botao ? botao("botao", c.botao, { x: a.x, y: a.base - 96, w: a.w }, { alinha: "center" }) : null, pe = b ? b.y : a.base;
      const t = titulo("titulo", c.titulo, { x: a.x, w: a.w, topo: a.topo, alto: q ? 220 : 330 }, { alinha: "center", max: q ? 116 : 146, linhas: 3 });
      const s = leitura("texto", c.texto, { x: a.x + 60, y: t.fim + 36, w: a.w - 120, h: 200 }, { alinha: "center", tamanho: q ? 38 : 42 });
      const de = s.y + s.h + 30, chao = pe - 34, w = Math.min((chao - de) * TORRE, a.W * 0.72);
      return { fundo: "papel", elementos: [...t.els, s, objeto("cartas", c.objeto || "cartas", TORRE, { cx: a.W / 2 + w * 0.08, base: chao, w }), b] };
    },
  });

  /** A história é uma só. O nicho troca as frases, sempre em cima de uma situação que aquele público vive. */
  window.NICHOS = {
    marketing: { nome: "Marketing", arroba: "@seuperfil", paginas: [
      ["capa", { titulo: "Cresceu rápido demais", texto: "Agora qualquer semana fraca preocupa." }],
      ["torto", { titulo: "Toda semana, uma carta nova", texto: "Mais um canal, mais um formato, mais uma promessa. Nada embaixo segurando." }],
      ["queda", { titulo: "Bastou um sopro", texto: "Duas semanas sem postar e ninguém lembrava o que você fazia." }],
      ["dois", { titulo: "Altura não é base", rotulo0: "Só altura", lado0: "Dez formatos na mesma semana.", rotulo1: "Com base", lado1: "Dois que você consegue manter." }],
      ["base", { titulo: "O que segura em pé", itens: "Uma promessa que cabe numa frase\nTrês assuntos que você repete sem medo\nUm dia fixo para responder gente" }],
      ["fecho", { titulo: "Monte de novo, pela base", texto: "Escreva a sua promessa antes do próximo post.", botao: "Salve para segunda-feira" }],
    ] },
    financas: { nome: "Finanças pessoais", arroba: "@seuperfil", paginas: [
      ["capa", { titulo: "Parcela pequena também derruba", texto: "Dez de cem reais são mil reais por mês." }],
      ["torto", { titulo: "Cada compra parecia leve", texto: "R$ 40 aqui, R$ 60 ali. Sozinha, nenhuma assusta." }],
      ["queda", { titulo: "Aí o carro quebrou", texto: "Um gasto fora do plano e a pilha inteira veio junto." }],
      ["dois", { titulo: "Leve não é barato", rotulo0: "Pela parcela", lado0: "Cabe no mês, então eu levo.", rotulo1: "Pelo total", lado1: "Quanto custa até a última?" }],
      ["base", { titulo: "O que segura o mês", itens: "Some todas as parcelas numa folha só\nSepare a reserva antes de gastar\nSó parcele o que dura mais que a dívida" }],
      ["fecho", { titulo: "Some tudo hoje", texto: "Abra o aplicativo do banco e escreva o número.", botao: "Envie para quem parcela tudo" }],
    ] },
    confeitaria: { nome: "Confeitaria", arroba: "@seuperfil", paginas: [
      ["capa", { titulo: "Agenda cheia também desmorona", texto: "Sem preço certo, cada pedido novo pesa mais." }],
      ["torto", { titulo: "Mais bolo, menos sobra", texto: "O caderno encheu e a conta continuou vazia." }],
      ["queda", { titulo: "Um pedido deu errado", texto: "O bolo refeito comeu o lucro do sábado inteiro." }],
      ["dois", { titulo: "Cheia não é lucrativa", rotulo0: "No olho", lado0: "Cobro parecido com a vizinha.", rotulo1: "Na conta", lado1: "Cobro custo, hora e folga." }],
      ["base", { titulo: "O que vai no preço", itens: "Ingrediente, gás e embalagem\nA sua hora, com valor definido\nUma folga para o que der errado" }],
      ["fecho", { titulo: "Refaça um preço hoje", texto: "Comece pelo bolo que você mais vende.", botao: "Salve para o próximo orçamento" }],
    ] },
  };
  window.novoPost = (nicho, formato, paleta = "baralho") => ({ versao: 1, nicho, formato, paleta, arroba: NICHOS[nicho].arroba, paginas: NICHOS[nicho].paginas.map(([l, c]) => Motor.novaPagina(l, c, formato)) });
})();
