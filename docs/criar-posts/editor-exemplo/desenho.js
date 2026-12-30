/*
 * DESENHO: o único lugar que transforma dados em imagem.
 * O editor, as miniaturas e o PNG chamam a mesma função. Se cada um tivesse a sua, a arte baixada sairia diferente da tela.
 */
const Desenho = (() => {
  const { FORMATOS, FONTES, cor, corAtras, tamanhoQueCabe } = Motor;
  const div = (estilo, pai) => { const d = document.createElement("div"); Object.assign(d.style, estilo); if (pai) pai.append(d); return d; };

  function estiloDoTexto(el, tamanho, hex) {
    return {
      fontFamily: `"${FONTES[el.fonte]}"`, fontWeight: el.peso, fontStyle: el.italico ? "italic" : "normal", fontSize: `${tamanho}px`, lineHeight: el.entrelinha,
      letterSpacing: `${el.espaco || 0}em`, textAlign: el.alinha, color: hex, whiteSpace: el.umaLinha ? "nowrap" : "pre-wrap", fontKerning: "normal",
      // Duas linhas saem do mesmo comprimento; em três ou mais, basta não sobrar palavra sozinha na última.
      textWrap: el.umaLinha ? "nowrap" : el.h < tamanho * el.entrelinha * 2.6 ? "balance" : "pretty",
    };
  }
  function desenharPagina(post, n, { semTexto } = {}) {
    const pagina = post.paginas[n], { w, h } = FORMATOS[post.formato];
    const raiz = div({ position: "relative", width: `${w}px`, height: `${h}px`, overflow: "hidden", background: cor(pagina.fundo, post.paleta) });
    pagina.elementos.forEach((el, i) => {
      const atras = corAtras(pagina, i, post.paleta);
      const caixa = div({ position: "absolute", left: `${el.x}px`, top: `${el.y}px`, width: `${el.w}px`, height: `${el.h}px`, transform: el.giro ? `rotate(${el.giro}deg)` : "", opacity: el.opacidade ?? 1 }, raiz);
      caixa.dataset.id = el.id;
      if (el.tipo === "forma") { caixa.style.background = cor(el.cor, post.paleta, atras); caixa.style.borderRadius = `${el.raio || 0}px`; }
      if (el.tipo === "imagem") {
        const img = new Image(); img.src = IMAGENS[el.src] || el.src; img.draggable = false; caixa.append(img);
        Object.assign(img.style, { display: "block", width: "100%", height: "100%", objectFit: el.corte ? "cover" : "contain", objectPosition: el.corte === "baixo" ? "50% 100%" : "50% 50%", transform: el.espelho ? "scaleX(-1)" : "", filter: el.tom === "pb" ? "grayscale(1) contrast(1.12)" : "" });
      }
      if (el.tipo === "texto") {
        const texto = el.texto.replace("{{arroba}}", post.arroba).replace("{{pagina}}", `${n + 1}/${post.paginas.length}`), t = tamanhoQueCabe(el, texto);
        const fundo = el.fundo ? cor(el.fundo, post.paleta, atras) : null;
        Object.assign(caixa.style, estiloDoTexto(el, t, cor(el.cor, post.paleta, fundo || atras)));
        if (fundo) Object.assign(caixa.style, { background: fundo, borderRadius: `${el.raio || 0}px`, lineHeight: `${el.h}px` });
        if (semTexto !== el.id) caixa.textContent = texto;
      }
    });
    return raiz;
  }

  const fontesProntas = () => Promise.all(ARQUIVOS_DE_FONTE.map(async f => document.fonts.add(await new FontFace(f.familia, `url(${f.src})`, { weight: String(f.peso), style: f.estilo }).load())));
  /** PNG no tamanho exato, sem alças nem guias: a página é desenhada de novo, com as fontes embutidas. */
  async function baixarPng(post, n) {
    const { w, h } = FORMATOS[post.formato], no = desenharPagina(post, n);
    await Promise.all([...no.querySelectorAll("img")].map(i => i.decode()));
    const css = document.createElement("style");
    css.textContent = ARQUIVOS_DE_FONTE.map(f => `@font-face{font-family:"${f.familia}";font-weight:${f.peso};font-style:${f.estilo};src:url(${f.src})}`).join("");
    no.prepend(css); no.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(no)}</foreignObject></svg>`;
    const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; await img.decode();
    // A primeira pintura pode sair antes de a fonte embutida valer: pinta, espera e pinta de novo.
    const tela = document.createElement("canvas"); tela.width = w; tela.height = h; const c = tela.getContext("2d");
    c.drawImage(img, 0, 0); await new Promise(r => setTimeout(r, 120)); c.clearRect(0, 0, w, h); c.drawImage(img, 0, 0);
    return new Promise(r => tela.toBlob(r, "image/png"));
  }
  return { desenharPagina, estiloDoTexto, fontesProntas, baixarPng };
})();
