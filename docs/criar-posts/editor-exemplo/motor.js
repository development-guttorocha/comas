/*
 * MOTOR: o post como dados. Nada aqui toca na tela.
 * Ordem de leitura: 1 modelo, 2 cor, 3 medida, 4 peças, 5 remontar sem perder edição, 6 revisão.
 */
const Motor = (() => {
  /* ------------------------------------------------------------ 1. modelo */
  const FORMATOS = { retrato: { w: 1080, h: 1350 }, quadrado: { w: 1080, h: 1080 }, story: { w: 1080, h: 1920 } };
  /** Área útil: o texto mora aqui. No story, o topo e o pé são cobertos pela interface do Instagram. */
  function area(formato) {
    const { w, h } = FORMATOS[formato], M = 112;
    const topo = formato === "story" ? 270 : formato === "quadrado" ? 92 : 124, pe = formato === "story" ? 320 : formato === "quadrado" ? 84 : 112;
    return { W: w, H: h, M, x: M, w: w - 2 * M, topo, base: h - pe, formato };
  }

  /* ------------------------------------------------------------ 2. cor */
  /** A cor de cada peça é um papel, não um valor. Trocar a paleta recolore o post inteiro. */
  const PALETAS = {
    baralho: { nome: "Baralho", papel: "#F4ECDF", claro: "#FFFFFF", tinta: "#1B1412", escuro: "#1B1412", destaque: "#C2201F", apoio: "#6A5A50" },
    feltro: { nome: "Feltro", papel: "#E9EDDF", claro: "#FFFFFF", tinta: "#11261C", escuro: "#11261C", destaque: "#B3261E", apoio: "#4E6156" },
    noite: { nome: "Noite", papel: "#17151F", claro: "#23202E", tinta: "#F6EEDD", escuro: "#050409", destaque: "#FF6B57", apoio: "#B8AFC4" },
  };
  const canal = v => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luz = hex => { const n = parseInt(hex.slice(1), 16); return 0.2126 * canal(n >> 16) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255); };
  const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  /**
   * `atras`: a cor que está embaixo da peça.
   * "legivel": a tinta ou o papel, o que se ler melhor. "vivo": o destaque, se ele se ler; senão, "legivel".
   */
  function cor(token, paleta, atras) {
    const p = PALETAS[paleta];
    if (token[0] === "#") return token;
    if (p[token]) return p[token];
    const fundo = atras || p.papel, opcoes = [p.tinta, p.papel, "#FFFFFF", "#111111"], legivel = opcoes.find(c => contraste(c, fundo) >= 7) || opcoes.sort((a, b) => contraste(b, fundo) - contraste(a, fundo))[0];
    return token === "vivo" && contraste(p.destaque, fundo) >= 4.5 ? p.destaque : legivel;
  }

  /* ------------------------------------------------------------ 3. medida */
  const FONTES = { cartaz: "Bodoni Moda", texto: "Instrument Sans" };
  let regua;
  const caneta = () => (regua ||= document.createElement("canvas").getContext("2d"));
  const letra = e => `${e.italico ? "italic " : ""}${e.peso} 200px "${FONTES[e.fonte]}"`;
  /** Largura em corpos (1 = o tamanho da letra). Só vale depois que a fonte carregou. */
  function largura(texto, e) {
    const c = caneta(); c.font = letra(e);
    return c.measureText(texto).width / 200 + texto.length * (e.espaco || 0);
  }
  /** Alturas em corpos: `sobe` e `desce` são da caixa da fonte, `cap` é a maiúscula. */
  function metrica(e) {
    const c = caneta(); c.font = letra(e);
    const caixa = c.measureText("H"), rabo = c.measureText("gpqç");
    return { sobe: caixa.fontBoundingBoxAscent / 200, desce: caixa.fontBoundingBoxDescent / 200, cap: caixa.actualBoundingBoxAscent / 200, rabo: rabo.actualBoundingBoxDescent / 200 };
  }
  const FRACAS = /^(a|o|as|os|e|é|de|da|do|das|dos|em|no|na|nos|nas|um|uma|que|com|por|para|se|sem|ao|à|também)$/i;
  /** Todas as formas de quebrar `palavras` em `n` linhas; nota menor é melhor. */
  function quebrar(texto, n, e) {
    const p = texto.trim().split(/\s+/); let melhor = null;
    n = Math.min(n, p.length);
    (function anda(i, linhas) {
      if (linhas.length === n - 1) {
        const todas = [...linhas, p.slice(i).join(" ")], ls = todas.map(l => largura(l, e)), maior = Math.max(...ls);
        const nota = maior + (maior - Math.min(...ls)) * 0.25 + todas.slice(0, -1).filter(l => FRACAS.test(l.split(" ").pop())).length * maior * 0.35;
        if (!melhor || nota < melhor.nota) melhor = { nota, linhas: todas, maior };
        return;
      }
      for (let j = i + 1; j <= p.length - (n - 1 - linhas.length); j++) anda(j, [...linhas, p.slice(i, j).join(" ")]);
    })(0, []);
    return melhor;
  }
  /** Quantas linhas um parágrafo ocupa nesta largura. */
  function contarLinhas(texto, e, w, tamanho) {
    const vao = largura(" ", e); let total = 0;
    for (const par of texto.split("\n")) {
      let usado = 0, linhas = 1;
      for (const p of par.split(/ +/)) {
        const l = largura(p, e), novo = usado ? usado + vao + l : l;
        if (usado && novo * tamanho > w * 0.995) { linhas++; usado = l; } else usado = novo;
      }
      total += linhas;
    }
    return total;
  }

  /* ------------------------------------------------------------ 4. peças */
  let ordem = 0;
  /**
   * Toda peça tem `papel` (o que ela é: titulo, texto, foto, assinatura, enfeite, livre) e `parte`
   * (título em três linhas = partes 0, 1 e 2). É o par papel + parte que permite reencontrar a peça depois.
   */
  const peca = (tipo, papel, caixa, o = {}) => ({
    id: "", tipo, papel, parte: 0, x: Math.round(caixa.x), y: Math.round(caixa.y), w: Math.round(caixa.w), h: Math.round(caixa.h), giro: 0, ...o,
  });
  const TXT = { fonte: "texto", peso: 500, tamanho: 40, cor: "legivel", alinha: "left", entrelinha: 1.36, espaco: -0.01 };
  /** Uma linha posta pela tinta: `topo` é o alto da maiúscula, não o alto da caixa. */
  function linha(papel, texto, { x, w, topo }, o) {
    const e = { ...TXT, espaco: -0.02, ...o }, m = metrica(e), em = largura(texto, e);
    const tamanho = Math.floor(Math.min(o.max || 999, (w * 0.985) / em, (o.alto || 999) / m.cap)), alt = Math.ceil((m.sobe + m.desce) * tamanho);
    delete e.max; delete e.alto;
    const el = peca("texto", papel, { x, y: topo - (m.sobe - m.cap) * tamanho, w, h: alt }, { ...e, texto, tamanho, entrelinha: m.sobe + m.desce, umaLinha: true });
    return { el, base: topo + m.cap * tamanho, fim: topo + (m.cap + (/[gjpqyçQ,;]/.test(texto) ? m.rabo : 0)) * tamanho, tamanho };
  }
  /** Título em linhas: escolhe a quebra que deixa a letra maior sem passar de `alto`. */
  function titulo(papel, texto, { x, w, topo, alto }, o = {}) {
    const e = { ...TXT, fonte: "cartaz", peso: 800, espaco: -0.025, ...o }, m = metrica(e), passo = m.cap + (o.folga ?? 0.36);
    let melhor = null;
    for (let n = 1; n <= (o.linhas || 4); n++) {
      const q = quebrar(texto, n, e); if (!q) continue;
      const tamanho = Math.floor(Math.min(o.max || 170, (w * 0.985) / q.maior, alto / (m.cap + (q.linhas.length - 1) * passo + m.rabo)));
      if (!melhor || tamanho > melhor.tamanho * 1.04) melhor = { tamanho, linhas: q.linhas };
    }
    const { folga, linhas, ...est } = e, els = []; let fim = topo;
    melhor.linhas.forEach((l, i) => { const r = linha(papel, l, { x, w, topo: topo + i * passo * melhor.tamanho }, { ...est, max: melhor.tamanho }); r.el.parte = i + (o.parte || 0); els.push(r.el); fim = r.fim; });
    return { els, fim: Math.round(fim), tamanho: melhor.tamanho };
  }
  /** Espaço que não quebra entre "R$" e o valor, e entre o número e a unidade. */
  const colar = t => t.replace(/(R\$|nº) (?=\d)/g, "$1\u00a0").replace(/(\d) (?=(?:%|px|kg|g|ml|h|min|mil|reais)\b)/g, "$1\u00a0");
  /** Parágrafo com a altura que ele ocupa de verdade. Encolhe só até 32 px: abaixo disso, corte o texto. */
  function leitura(papel, escrito, { x, y, w, h = 400 }, o = {}) {
    const texto = colar(escrito);
    const e = { ...TXT, ...o }; let t = e.tamanho, n;
    for (;;) { n = contarLinhas(texto, e, w, t); if (n * t * e.entrelinha <= h || t <= 32) break; t--; }
    return peca("texto", papel, { x, y, w, h: Math.ceil(n * t * e.entrelinha) + 2 }, { ...e, texto, tamanho: t });
  }
  /** Botão: a caixa nasce do texto. */
  function botao(papel, texto, { x, y, w }, o = {}) {
    const e = { ...TXT, peso: 700, tamanho: 38, espaco: -0.01, ...o }; let t = e.tamanho;
    while ((largura(texto, e) + 1.9) * t > w && t > 30) t--;
    const cw = Math.min(w, Math.ceil((largura(texto, e) + 1.9) * t)), cx = o.alinha === "center" ? x + (w - cw) / 2 : x;
    return peca("texto", papel, { x: cx, y, w: cw, h: Math.round(t * 2.5) }, { ...e, texto, tamanho: t, alinha: "center", fundo: "destaque", raio: 999, umaLinha: true });
  }
  const forma = (nome, caixa, corDela, o = {}) => peca("forma", "enfeite", caixa, { nome, cor: corDela, ...o });
  /** `razao`: largura dividida por altura do arquivo. A caixa sai com a proporção do objeto, sem sobra em volta. */
  const objeto = (nome, src, razao, { cx, base, w }, o = {}) => peca("imagem", "foto", { x: cx - w / 2, y: base - w / razao, w, h: w / razao }, { nome, src, ...o });
  function assinatura(a, o = {}) {
    const y = a.base - 34;
    return [
      peca("texto", "assinatura", { x: a.x, y, w: 460, h: 40 }, { ...TXT, tamanho: 30, entrelinha: 1.3, texto: "{{arroba}}", umaLinha: true, ...o }),
      peca("texto", "assinatura", { x: a.x + a.w - 160, y, w: 160, h: 40 }, { ...TXT, tamanho: 30, entrelinha: 1.3, texto: "{{pagina}}", alinha: "right", umaLinha: true, parte: 1, ...o }),
    ];
  }

  /* ------------------------------------------------------------ 5. montar e remontar */
  const LAYOUTS = {};
  const registrar = (id, def) => { LAYOUTS[id] = { id, ...def }; };
  /** Endereço fixo: o mesmo papel, nome e parte dão sempre o mesmo id. A seleção e as edições sobrevivem à remontagem. */
  const chave = el => `${el.papel}.${el.tipo}.${el.nome || ""}.${el.parte}`;
  function montar(pagina, formato) {
    const { fundo, elementos } = LAYOUTS[pagina.layout].montar(pagina.conteudo, area(formato), pagina);
    return { ...pagina, fundo, elementos: elementos.filter(Boolean).map(el => ({ ...el, id: `${pagina.id}/${chave(el)}` })) };
  }
  const novaPagina = (layout, conteudo, formato) => montar({ id: `p${++ordem}${Math.random().toString(36).slice(2, 6)}`, layout, conteudo, apagados: [] }, formato);

  /** O que acompanha a peça quando o desenho da página muda. Posição e tamanho ficam: são do desenho antigo. */
  const DE_ESTILO = ["cor", "fonte", "peso", "italico", "alinha", "fundo", "tom", "src", "espelho", "opacidade"];
  /** Toda mudança da pessoa passa por aqui: aplica e anota em `meu` só o que ela mexeu. */
  const mexer = (el, muda) => ({ ...el, ...muda, meu: { ...el.meu, ...muda, ...(muda.texto === undefined ? {} : { texto: undefined }) } });
  /** O texto que está na arte volta para o conteúdo, juntando as linhas do título. */
  function sincronizar(pagina) {
    const conteudo = { ...pagina.conteudo };
    for (const papel of Object.keys(conteudo)) {
      const els = pagina.elementos.filter(e => e.tipo === "texto" && e.papel === papel).sort((a, b) => a.parte - b.parte);
      if (els.length) conteudo[papel] = els.map(e => e.texto.trim()).filter(Boolean).join(papel === "itens" ? "\n" : " ");
    }
    return { ...pagina, conteudo };
  }
  /**
   * Refaz a página (outro desenho, outro formato, texto novo) sem jogar fora o que a pessoa fez:
   * texto vem do conteúdo, estilo mexido volta para a peça do mesmo papel, peça livre fica, peça apagada continua apagada.
   */
  function remontar(pagina, { layout = pagina.layout, de, para, conteudo } = {}) {
    const base = sincronizar(pagina), mesmo = layout === pagina.layout, mesmoTamanho = de === para;
    const nova = montar({ ...base, layout, conteudo: conteudo || base.conteudo, apagados: mesmo ? pagina.apagados : [] }, para);
    const minhas = pagina.elementos.filter(e => e.meu);
    let els = nova.elementos.map(el => {
      const antiga = minhas.find(m => chave(m) === chave(el)) || (el.papel !== "enfeite" && minhas.find(m => m.papel === el.papel && m.tipo === el.tipo));
      if (!antiga) return el;
      const exata = chave(antiga) === chave(el), meu = {};
      for (const [k, v] of Object.entries(antiga.meu)) if (v !== undefined && (DE_ESTILO.includes(k) || (exata && mesmo && mesmoTamanho))) meu[k] = v;
      return Object.keys(meu).length ? { ...el, ...meu, meu } : el;
    });
    if (mesmo) els = els.filter(e => !pagina.apagados.includes(chave(e)));
    const A = FORMATOS[de], B = FORMATOS[para], livres = pagina.elementos.filter(e => e.papel === "livre").map(e => ({ ...e, x: Math.round(e.x + (B.w - A.w) / 2), y: Math.round((e.y + e.h / 2) * (B.h / A.h) - e.h / 2) }));
    return { ...nova, elementos: [...els, ...livres] };
  }
  function apagar(pagina, id) {
    const el = pagina.elementos.find(e => e.id === id); if (!el) return pagina;
    return { ...pagina, elementos: pagina.elementos.filter(e => e.id !== id), apagados: el.papel === "livre" ? pagina.apagados : [...pagina.apagados, chave(el)] };
  }

  /* ------------------------------------------------------------ 6. revisão automática */
  /** A cor que está atrás de uma peça: o fundo ou a última forma opaca que contém o centro dela. */
  function corAtras(pagina, i, paleta) {
    const el = pagina.elementos[i], cx = el.x + el.w / 2, cy = el.y + el.h / 2; let c = cor(pagina.fundo, paleta);
    for (const f of pagina.elementos.slice(0, i)) if (f.tipo === "forma" && (f.opacidade ?? 1) > 0.85 && cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h) c = cor(f.cor, paleta, c);
    return c;
  }
  /** O tamanho que cabe na caixa: texto longo encolhe em vez de vazar. */
  function tamanhoQueCabe(el, texto = el.texto) {
    if (el.umaLinha) return Math.max(12, Math.min(el.tamanho, Math.floor(((el.w - (el.fundo ? el.tamanho * 1.2 : 0)) * 1.01) / Math.max(0.1, largura(texto, el)))));
    let t = el.tamanho; while (t > 16 && contarLinhas(texto, el, el.w, t) * t * el.entrelinha > el.h + 4) t--; return t;
  }
  function tinta(el) {
    const t = tamanhoQueCabe(el), m = metrica(el); if (!el.umaLinha || el.fundo) return el;
    const lw = largura(el.texto, el) * t, base = el.y + el.h / 2 + ((m.sobe - m.desce) / 2) * t;
    return { x: el.alinha === "right" ? el.x + el.w - lw : el.alinha === "center" ? el.x + (el.w - lw) / 2 : el.x, y: base - m.cap * t, w: lw, h: m.cap * t };
  }
  function revisar(pagina, formato, paleta) {
    const a = area(formato), avisos = [], textos = pagina.elementos.map((el, i) => ({ el, i })).filter(({ el }) => el.tipo === "texto" && el.texto.trim());
    const diz = (el, m) => avisos.push(`${el.papel}: ${m}`);
    for (const { el, i } of textos) {
      const t = tamanhoQueCabe(el), atras = corAtras(pagina, i, paleta), fundo = el.fundo ? cor(el.fundo, paleta, atras) : atras, r = contraste(cor(el.cor, paleta, fundo), fundo), c = tinta(el);
      if (t < 28) diz(el, `letra com ${t} px; o mínimo é 28`);
      if (r < 4.5) diz(el, `contraste ${r.toFixed(1)}; o mínimo é 4,5`);
      if (c.x < 48 || c.x + c.w > a.W - 48 || c.y < (formato === "story" ? 220 : 48) || c.y + c.h > a.H - (formato === "story" ? 250 : 48)) diz(el, "perto demais da borda");
      for (const o of textos) if (o.i > i) { const d = tinta(o.el); if (Math.min(c.x + c.w, d.x + d.w) - Math.max(c.x, d.x) > 4 && Math.min(c.y + c.h, d.y + d.h) - Math.max(c.y, d.y) > 4) diz(el, `encosta em ${o.el.papel}`); }
    }
    // Texto e objeto só se cruzam por decisão: a peça que cobre de propósito declara `cobre` com o papel do texto.
    for (const { el } of textos) for (const o of pagina.elementos) if (o.tipo === "imagem" && o.cobre !== el.papel) {
      const c = tinta(el), dx = Math.min(c.x + c.w, o.x + o.w * 0.95) - Math.max(c.x, o.x + o.w * 0.05), dy = Math.min(c.y + c.h, o.y + o.h) - Math.max(c.y, o.y);
      if (dx > 12 && dy > 12) diz(el, `cruza com a imagem ${o.nome}`);
    }
    const palavras = textos.filter(({ el }) => el.papel !== "assinatura").map(({ el }) => el.texto).join(" ").split(/\s+/).length;
    if (palavras > 45) avisos.push(`página: ${palavras} palavras; o ideal é até 45`);
    return avisos;
  }

  return { FORMATOS, PALETAS, FONTES, LAYOUTS, FRACAS, DE_ESTILO, area, cor, contraste, largura, metrica, peca, linha, titulo, leitura, botao, forma, objeto, assinatura, registrar, montar, novaPagina, mexer, sincronizar, remontar, apagar, corAtras, tamanhoQueCabe, revisar };
})();
