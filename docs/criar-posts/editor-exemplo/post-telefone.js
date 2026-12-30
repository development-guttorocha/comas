/*
 * REFEITO: o carrossel de direito que um agente entregou ("Na hora do acordo"), com o mesmo assunto e a mesma paleta.
 * A frase boa já estava lá, escondida numa coluna da página 4: "Ficou tudo combinado no telefone". Ela virou a história.
 * História: um telefone. No gancho na capa, fora do gancho quando a outra pessoa nega, e no gancho de novo, com a prova por cima.
 * Cor com função: amarelo é o que foi só falado; azul é o que ficou escrito. A página muda de cor quando o acordo muda de estado.
 */
(() => {
  const { registrar, linha, titulo, leitura, botao, forma, objeto, assinatura } = Motor;
  const GANCHO = 1000 / 835, FORA = 1000 / 527, FINA = { fonte: "cartaz", peso: 500, italico: true, espaco: -0.02 }, GIGANTE = { fonte: "cartaz", peso: 800, espaco: -0.04 };
  Object.assign(Motor.PALETAS, { baralho: { nome: "Voz e papel", papel: "#F2B63D", claro: "#F6EEDF", tinta: "#0E1B2C", escuro: "#0E1B2C", destaque: "#0E1B2C", apoio: "#3B4A5E" } });
  delete Motor.PALETAS.feltro; delete Motor.PALETAS.noite;

  /** Mensagem escrita: o balão nasce do tamanho do texto. É a prova, então é o maior texto corrido do post. */
  function mensagem(papel, texto, { x, w, topo, h = 300, pe }, o = {}) {
    const p = 40, t = leitura(papel, texto, { x: x + p, y: 0, w: w - 2 * p, h: h - 2 * p }, { tamanho: 46, peso: 600, entrelinha: 1.26, cor: "tinta", ...o });
    const alto = t.h + 2 * p, y = pe === undefined ? topo : pe - alto; t.y = Math.round(y + p);
    return { els: [forma(`balao-${papel}`, { x, y, w, h: alto }, o.balao || "claro", { raio: 44 }), t], topo: y, fim: y + alto };
  }

  registrar("tel-capa", { nome: "Palavra e telefone", serve: ["capa"], montar(c, a) {
    const q = a.formato === "quadrado", p = c.titulo.split(/\s+/), forte = p.pop();
    const l = titulo("titulo", p.join(" "), { x: a.x, w: a.w, topo: a.topo, alto: q ? 170 : 240 }, { ...FINA, max: q ? 96 : 118, linhas: 2 });
    const f = linha("titulo", forte, { x: a.x - 40, w: a.w + 80, topo: l.fim + (q ? 34 : 50) }, { ...GIGANTE, alto: 260, max: 380 });
    const s = leitura("texto", c.texto, { x: a.x, y: 0, w: a.w * 0.4, h: 420 }, { tamanho: q ? 38 : 44 }); s.y = Math.round(a.base - 74 - s.h);
    const chao = a.formato === "story" ? a.base - 40 : a.H - 30, w = Math.min((chao - f.base + f.tamanho * 0.12) * GANCHO, a.W * (q ? 0.56 : 0.72));
    // O telefone sai pela direita da página: por isso cabe grande, e a borda é o apoio dele.
    const cx = Math.max(a.W - w * 0.36, a.x + a.w * 0.4 + 20 + w / 2);
    return { fundo: "papel", elementos: [...l.els, { ...f.el, parte: l.els.length }, objeto("telefone", "gancho", GANCHO, { cx, base: chao, w }, { cobre: "titulo" }), s, ...assinatura(a).slice(0, 1)] };
  } });

  registrar("tel-negou", { nome: "Fora do gancho", serve: ["passo"], montar(c, a) {
    const q = a.formato === "quadrado", w = a.W * (q ? 0.74 : 1.06), chao = a.formato === "story" ? a.base - 20 : a.H - (q ? 20 : 44);
    const s = leitura("texto", c.texto, { x: a.x, y: 0, w: a.w * 0.9, h: 240 }, { tamanho: q ? 38 : 44 });
    const t = titulo("titulo", c.titulo, { x: a.x - 10, w: a.w + 20, topo: a.topo, alto: chao - w / FORA - a.topo - s.h - (q ? 60 : 110) }, { ...GIGANTE, max: q ? 170 : 250, linhas: 3 });
    s.y = Math.round(t.fim + (q ? 34 : 56));
    return { fundo: "papel", elementos: [...t.els, s, objeto("telefone", "fora", FORA, { cx: a.W * 0.54, base: chao, w })] };
  } });

  registrar("tel-dois", { nome: "Falado e escrito", serve: ["comparar"], montar(c, a) {
    const q = a.formato === "quadrado", corte = Math.round(a.H * (q ? 0.47 : 0.455)), sub = { ...FINA, max: q ? 84 : 112 };
    const r0 = linha("rotulo0", c.rotulo0, { x: a.x, w: a.w, topo: a.topo }, sub), l0 = leitura("lado0", c.lado0, { x: a.x, y: r0.fim + 34, w: a.w * 0.42, h: corte - r0.fim - 60 }, { tamanho: q ? 38 : 50 });
    const wt = Math.min(a.W * (q ? 0.52 : 0.6), (corte - a.topo) * FORA), r1 = linha("rotulo1", c.rotulo1, { x: a.x, w: a.w, topo: corte + (q ? 56 : 84) }, sub);
    const resta = a.base - 60 - r1.fim - 40, m1 = mensagem("lado1", c.lado1, { x: a.x, w: a.w * 0.8, topo: r1.fim + (q ? 26 : 40), h: resta * 0.62 }, { tamanho: q ? 38 : 46 });
    const m2 = mensagem("resposta", c.resposta, { x: a.x + a.w * 0.58, w: a.w * 0.42, topo: m1.fim + (q ? 14 : 20), h: 400 }, { tamanho: q ? 36 : 46, balao: "papel" });
    return { fundo: "papel", elementos: [forma("escrito", { x: 0, y: corte, w: a.W, h: a.H - corte }, "escuro"), r0.el, l0, objeto("telefone", "fora", FORA, { cx: a.W * (q ? 0.77 : 0.79), base: corte + 26, w: wt }), r1.el, ...m1.els, ...m2.els, ...assinatura(a)] };
  } });

  registrar("tel-escreva", { nome: "A mensagem inteira", serve: ["lista"], montar(c, a) {
    const q = a.formato === "quadrado", t = titulo("titulo", c.titulo, { x: a.x, w: a.w, topo: a.topo, alto: q ? 130 : 190 }, { ...GIGANTE, max: q ? 116 : 150, linhas: 2 });
    const itens = c.itens.split("\n").slice(0, 4), topo = t.fim + (q ? 40 : 60), fim = a.base - 72, cada = Math.min((fim - topo - 40) / itens.length, 240), alto = cada * itens.length + 40;
    const linhas = itens.flatMap((it, i) => {
      const y = topo + 20 + i * cada, n = linha("enfeite", String(i + 1), { x: a.x + 44, w: 90, topo: 0 }, { ...FINA, cor: "tinta", max: q ? 84 : 110 }), e = leitura("itens", it, { x: a.x + 160, y: 0, w: a.w - 210, h: cada - 20 }, { tamanho: q ? 40 : 48, peso: 600, entrelinha: 1.2, cor: "tinta", parte: i });
      e.y = Math.round(y + (cada - e.h) / 2); n.el.y = Math.round(n.el.y + y + (cada - n.base) / 2);
      return [i ? forma(`fio${i}`, { x: a.x + 44, y, w: a.w - 88, h: 2 }, "tinta", { opacidade: 0.2 }) : null, { ...n.el, nome: "numero", parte: i }, e];
    });
    return { fundo: "escuro", elementos: [...t.els, forma("balao", { x: a.x, y: topo, w: a.w, h: alto }, "claro", { raio: 48 }), ...linhas, ...assinatura(a)] };
  } });

  registrar("tel-fecho", { nome: "No gancho, com a prova", serve: ["fecho"], montar(c, a) {
    const q = a.formato === "quadrado", t = titulo("titulo", c.titulo, { x: a.x, w: a.w, topo: a.topo, alto: q ? 210 : 340 }, { ...GIGANTE, max: q ? 104 : 132, linhas: 3 });
    const b = { ...botao("botao", c.botao, { x: a.x, y: a.base - 96, w: a.w }), fundo: "papel" }, de = t.fim + 30, chao = b.y - (q ? 20 : 44), w = Math.min((chao - de) * GANCHO, a.W * 0.86);
    const m = mensagem("texto", c.texto, { x: a.x, w: a.w * (q ? 0.4 : 0.56), pe: chao - (q ? 10 : 30), h: 280 }, { tamanho: q ? 38 : 50, balao: "papel" });
    return { fundo: "claro", elementos: [...t.els, objeto("telefone", "gancho", GANCHO, { cx: a.W - w * 0.46, base: chao, w }, { cobre: "texto" }), ...m.els, b] };
  } });

  window.NICHOS = { direito: { nome: "Direito", arroba: "@seuperfil", paginas: [
    ["tel-capa", { titulo: "Ficou combinado por telefone", texto: "Três meses depois, cada um lembra de um jeito." }],
    ["tel-negou", { titulo: "Eu não falei isso", texto: "O acordo de boca pode valer. O difícil é provar o que foi dito." }],
    ["tel-dois", { rotulo0: "Só na voz", lado0: "Fechamos em dez vezes, lembra?", rotulo1: "Por escrito", lado1: "Confirmando: 10 parcelas, todo dia 5.", resposta: "Confirmado." }],
    ["tel-escreva", { titulo: "Desligou? Escreva", itens: "Quem combinou com quem\nO valor e as datas\nO que acontece se atrasar\nPeça um “confirmo” de volta" }],
    ["tel-fecho", { titulo: "Que acordo seu só existe de boca?", texto: "Mande a mensagem hoje.", botao: "Salve para a próxima ligação" }],
  ] } };
  window.novoPost = (nicho, formato, paleta = "baralho") => ({ versao: 1, nicho, formato, paleta, arroba: NICHOS[nicho].arroba, paginas: NICHOS[nicho].paginas.map(([l, c]) => Motor.novaPagina(l, c, formato)) });
})();
