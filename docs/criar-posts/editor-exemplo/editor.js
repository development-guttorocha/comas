/*
 * EDITOR: a pessoa mexe em dados, e a tela é redesenhada a partir deles.
 * Ninguém altera o DOM da arte à mão. Toda mudança passa por `mudar`, que guarda o passo de desfazer.
 */
(async () => {
  const { FORMATOS, PALETAS, LAYOUTS, area, mexer, remontar, apagar, revisar, cor, corAtras, tamanhoQueCabe } = Motor;
  const $ = s => document.querySelector(s), clone = v => JSON.parse(JSON.stringify(v));
  await Desenho.fontesProntas();

  let post = novoPost(Object.keys(NICHOS)[0], "retrato"), atual = 0, escolhida = null, editando = null, guias = [], passado = [], futuro = [], marca = { chave: "", hora: 0 };
  const pagina = () => post.paginas[atual], peca = () => pagina().elementos.find(e => e.id === escolhida);

  /** `chave`: mudanças seguidas com a mesma chave (um arrasto, uma digitação) viram um passo só de desfazer. */
  function mudar(fn, chave = "") {
    const agora = Date.now();
    if (!chave || marca.chave !== chave || agora - marca.hora > 700) { passado = [...passado.slice(-59), clone(post)]; futuro = []; }
    marca = { chave, hora: agora }; post = fn(post); pintar();
  }
  const naPagina = (fn, chave) => mudar(p => ({ ...p, paginas: p.paginas.map((g, i) => (i === atual ? fn(g) : g)) }), chave);
  const naPeca = (muda, chave) => naPagina(g => ({ ...g, elementos: g.elementos.map(e => (e.id === escolhida ? mexer(e, muda) : e)) }), chave && `${chave}:${escolhida}`);
  function desfazer(refazer) {
    const de = refazer ? futuro : passado; if (!de.length) return;
    (refazer ? passado : futuro).push(clone(post)); post = de.pop(); marca = { chave: "", hora: 0 }; editando = null; pintar();
  }

  /* ------------------------------------------------------------ palco */
  const escala = () => { const f = FORMATOS[post.formato], r = $("#palco").getBoundingClientRect(); return Math.min((r.width - 48) / f.w, (r.height - 48) / f.h); };
  const IMA = 6;
  /** Linhas em que a peça gruda: centro e margens da página, bordas e centros das outras peças. */
  function alvos(menos) {
    const a = area(post.formato), xs = [a.W / 2, a.x, a.x + a.w], ys = [a.H / 2, a.topo, a.base];
    for (const e of pagina().elementos) if (e.id !== menos && !e.giro && e.w < a.W) { xs.push(e.x, e.x + e.w / 2, e.x + e.w); ys.push(e.y, e.y + e.h / 2, e.y + e.h); }
    return { xs, ys };
  }
  const grudar = (pontos, linhas, folga) => { let m = null; for (const p of pontos) for (const l of linhas) if (Math.abs(l - p) <= folga && (!m || Math.abs(l - p) < Math.abs(m.d) - 0.5)) m = { d: l - p, em: l }; return m; };

  function arrastar(ev, tipo, jaEscolhida) {
    const el = peca(); if (!el || el.travada) return;
    ev.preventDefault(); ev.stopPropagation();
    const z = escala(), x0 = ev.clientX, y0 = ev.clientY, chave = `${tipo}${Date.now()}`, t = alvos(el.id), arte = $("#arte").getBoundingClientRect(); let andou = false;
    const move = e => {
      const dx = (e.clientX - x0) / z, dy = (e.clientY - y0) / z;
      if (!andou && Math.hypot(e.clientX - x0, e.clientY - y0) < 3) return; andou = true; marca.hora = Date.now(); guias = [];
      if (tipo === "girar") { let g = Math.round((Math.atan2(e.clientY - arte.top - (el.y + el.h / 2) * z, e.clientX - arte.left - (el.x + el.w / 2) * z) * 180) / Math.PI + 90); if (g > 180) g -= 360; return naPeca({ giro: Math.abs(g) < 3 ? 0 : g }, chave); }
      if (tipo === "mover") {
        let x = el.x + dx, y = el.y + dy;
        if (!e.ctrlKey && !e.metaKey && !el.giro) {
          const gx = grudar([x, x + el.w / 2, x + el.w], t.xs, IMA / z), gy = grudar([y, y + el.h / 2, y + el.h], t.ys, IMA / z);
          if (gx) { x += gx.d; guias.push({ x: gx.em }); } if (gy) { y += gy.d; guias.push({ y: gy.em }); }
        }
        return naPeca({ x: Math.round(x), y: Math.round(y) }, chave);
      }
      // Alça do canto: foto e linha de título crescem na proporção; parágrafo muda a largura e o texto quebra de novo.
      const w = Math.max(60, el.w + dx), k = w / el.w;
      if (el.tipo === "texto" && !el.umaLinha) return naPeca({ w: Math.round(w), h: Math.round(Math.max(40, el.h + dy)) }, chave);
      naPeca({ w: Math.round(w), h: Math.round(el.h * k), ...(el.tipo === "texto" ? { tamanho: Math.round(el.tamanho * k) } : {}) }, chave);
    };
    const solta = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", solta); guias = []; marca.chave = "";
      // Clique sem arrasto numa peça que já estava escolhida abre o texto. Não use `dblclick`: a arte foi redesenhada entre os dois cliques.
      if (!andou && jaEscolhida && el.tipo === "texto") abrirTexto(el.id); else pintar();
    };
    addEventListener("pointermove", move); addEventListener("pointerup", solta);
  }

  /** Texto editado na própria arte, com a mesma letra. Ao sair, o título inteiro é quebrado de novo. */
  function abrirTexto(id) {
    const el = pagina().elementos.find(e => e.id === id); if (!el || el.tipo !== "texto" || el.papel === "assinatura") return;
    escolhida = editando = id; pintar();
  }
  function fecharTexto() {
    if (!editando) return; const el = peca(); editando = null;
    if (el && el.papel !== "livre") naPagina(g => remontar(g, { de: post.formato, para: post.formato }), "texto"); else pintar();
  }

  function pintar() {
    if (escolhida && !peca()) escolhida = editando = null;
    const z = escala(), f = FORMATOS[post.formato], arte = $("#arte"), alcas = $("#alcas");
    arte.style.cssText = alcas.style.cssText = `width:${f.w * z}px;height:${f.h * z}px`;
    const no = Desenho.desenharPagina(post, atual, { semTexto: editando }); no.style.transform = `scale(${z})`; no.style.transformOrigin = "0 0"; arte.replaceChildren(no);
    // Alças e guias ficam numa camada à parte: nunca entram no PNG.
    const el = peca();
    if (!editando || !$("#campo")) {
      alcas.replaceChildren();
      if (el) {
        const q = document.createElement("div"); q.className = `quadro${el.travada ? " travado" : ""}`; q.style.cssText = `left:${el.x * z}px;top:${el.y * z}px;width:${el.w * z}px;height:${el.h * z}px;transform:rotate(${el.giro}deg)`;
        if (editando) {
          const c = document.createElement("textarea"); c.id = "campo"; c.value = el.texto; c.setAttribute("aria-label", "Texto na arte");
          const i = pagina().elementos.indexOf(el), atras = corAtras(pagina(), i, post.paleta), fundo = el.fundo ? cor(el.fundo, post.paleta, atras) : atras;
          Object.assign(c.style, Desenho.estiloDoTexto(el, tamanhoQueCabe(el) * z, cor(el.cor, post.paleta, fundo)));
          c.oninput = () => naPeca({ texto: c.value }, "digitar"); c.onblur = fecharTexto; c.onkeydown = e => { e.stopPropagation(); if (e.key === "Escape") c.blur(); };
          q.append(c); setTimeout(() => { c.focus(); c.select(); });
        } else if (!el.travada) for (const t of ["girar", "tamanho"]) { const b = document.createElement("i"); b.className = t; b.title = t === "girar" ? "Girar" : "Mudar o tamanho"; b.onpointerdown = e => arrastar(e, t); q.append(b); }
        alcas.append(q);
      }
      for (const g of guias) { const l = document.createElement("div"); l.className = "guia"; l.style.cssText = g.x !== undefined ? `left:${g.x * z}px;top:0;bottom:0;width:1px` : `top:${g.y * z}px;left:0;right:0;height:1px`; alcas.append(l); }
    }
    pintarPaginas(); pintarPainel(); pintarRevisao();
    $("#nicho").value = post.nicho; $("#formato").value = post.formato; $("#paleta").value = post.paleta; $("#desfazer").disabled = !passado.length; $("#refazer").disabled = !futuro.length;
  }
  $("#arte").addEventListener("pointerdown", ev => {
    if (editando) $("#campo")?.blur();
    const id = ev.target.closest("[data-id]")?.dataset.id || null, antes = escolhida; escolhida = id; pintar();
    if (id) arrastar(ev, "mover", antes === id);
  });

  /* ------------------------------------------------------------ páginas, painel e revisão */
  function pintarPaginas() {
    $("#paginas").replaceChildren(...post.paginas.map((g, i) => {
      const b = document.createElement("button"), f = FORMATOS[post.formato], k = 92 / f.h; b.className = i === atual ? "mini aqui" : "mini"; b.setAttribute("aria-label", `Página ${i + 1}`); b.style.cssText = `width:${f.w * k}px;height:92px`;
      const no = Desenho.desenharPagina(post, i); no.style.transform = `scale(${k})`; no.style.transformOrigin = "0 0"; no.style.pointerEvents = "none"; b.append(no);
      b.onclick = () => { atual = i; escolhida = editando = null; pintar(); }; return b;
    }));
  }
  const bt = (rotulo, fn, ligado) => { const b = document.createElement("button"); b.textContent = rotulo; b.onclick = fn; if (ligado !== undefined) b.setAttribute("aria-pressed", ligado); return b; };
  const grupo = (titulo, ...filhos) => { const s = document.createElement("section"), h = document.createElement("h2"), d = document.createElement("div"); h.textContent = titulo; d.append(...filhos); s.append(h, d); return s; };
  function cores(campo) {
    const el = peca(), i = pagina().elementos.indexOf(el), atras = corAtras(pagina(), i, post.paleta);
    return ["legivel", "vivo", "tinta", "destaque", "papel", "apoio"].map(t => { const b = bt("", () => naPeca({ [campo]: t }), el[campo] === t); b.className = "cor"; b.title = t; b.setAttribute("aria-label", `Cor ${t}`); b.style.background = cor(t, post.paleta, atras); return b; });
  }
  function camada(passo) { naPagina(g => { const e = [...g.elementos], i = e.findIndex(x => x.id === escolhida), j = Math.max(0, Math.min(e.length - 1, i + passo)); e.splice(j, 0, ...e.splice(i, 1)); return { ...g, elementos: e }; }); }
  function livre(el) { const id = `livre/${Date.now()}`; naPagina(g => ({ ...g, elementos: [...g.elementos, { ...el, id, papel: "livre", parte: 0, meu: undefined }] })); escolhida = id; pintar(); }
  function pintarPainel() {
    const el = peca(), p = $("#painel"), a = area(post.formato);
    if (editando) return;
    if (!el) {
      const tipo = NICHOS[post.nicho].paginas[atual]?.[0], serve = Object.values(LAYOUTS).filter(l => l.serve.some(s => LAYOUTS[tipo]?.serve.includes(s)));
      return p.replaceChildren(
        grupo("Desenho desta página", ...serve.map(l => bt(l.nome, () => naPagina(g => remontar(g, { layout: l.id, de: post.formato, para: post.formato })), l.id === pagina().layout))),
        grupo("Adicionar", bt("Texto", () => livre(Motor.leitura("livre", "Escreva aqui", { x: a.x, y: a.H / 2, w: 420 }, { tamanho: 44 }))), bt("Forma", () => livre(Motor.forma("livre", { x: a.x, y: a.H / 2, w: 240, h: 240 }, "destaque"))), bt("Imagem", () => $("#arquivo").click())),
        grupo("Como usar", Object.assign(document.createElement("p"), { textContent: "Clique numa peça para mexer nela. Clique de novo num texto escolhido para escrever. Ctrl solta a peça das linhas de alinhamento." })));
    }
    const partes = [];
    if (el.tipo === "texto") {
      partes.push(grupo("Cor da letra", ...cores("cor")));
      if (el.papel !== "assinatura") partes.push(grupo("Letra", bt("Cartaz", () => naPeca({ fonte: "cartaz", peso: 800, italico: false }), el.fonte === "cartaz" && !el.italico), bt("Cursiva", () => naPeca({ fonte: "cartaz", peso: 500, italico: true }), Boolean(el.italico)), bt("Texto", () => naPeca({ fonte: "texto", peso: 500, italico: false }), el.fonte === "texto")));
      partes.push(grupo("Alinhar", ...[["left", "Esquerda"], ["center", "Centro"], ["right", "Direita"]].map(([v, r]) => bt(r, () => naPeca({ alinha: v }), el.alinha === v))), grupo("Tamanho", bt("A−", () => naPeca({ tamanho: Math.round(el.tamanho * 0.92) })), bt("A+", () => naPeca({ tamanho: Math.round(el.tamanho * 1.08), ...(el.umaLinha ? { w: Math.round(el.w * 1.08), h: Math.round(el.h * 1.08) } : { h: Math.round(el.h * 1.2) }) }))));
      if (el.fundo) partes.push(grupo("Cor do fundo", ...cores("fundo")));
    }
    if (el.tipo === "forma") partes.push(grupo("Cor", ...cores("cor")));
    if (el.tipo === "imagem") partes.push(grupo("Imagem", bt("Trocar", () => { $("#arquivo").dataset.troca = "1"; $("#arquivo").click(); }), bt("Espelhar", () => naPeca({ espelho: !el.espelho }), Boolean(el.espelho)), bt("Preto e branco", () => naPeca({ tom: el.tom === "pb" ? "" : "pb" }), el.tom === "pb")));
    partes.push(grupo("Peça", bt("Para a frente", () => camada(1)), bt("Para trás", () => camada(-1)), bt("Duplicar", () => livre({ ...el, x: el.x + 30, y: el.y + 30 })), bt(el.travada ? "Destravar" : "Travar", () => naPeca({ travada: !el.travada }), Boolean(el.travada)), bt("Excluir", excluir)));
    p.replaceChildren(...partes);
  }
  const excluir = () => { const el = peca(); if (!el || el.travada) return; const id = escolhida; escolhida = null; naPagina(g => apagar(g, id)); };
  function pintarRevisao() {
    const av = revisar(pagina(), post.formato, post.paleta), r = $("#revisao"); r.className = av.length ? "tem" : "";
    r.textContent = av.length ? `Revisar: ${av.join("; ")}` : "Página sem avisos";
  }

  /* ------------------------------------------------------------ barra do topo */
  const opcoes = (sel, lista) => { $(sel).append(...lista.map(([v, t]) => new Option(t, v))); };
  opcoes("#nicho", Object.entries(NICHOS).map(([k, n]) => [k, n.nome])); opcoes("#formato", [["retrato", "Retrato 1080 × 1350"], ["quadrado", "Quadrado 1080 × 1080"], ["story", "Story 1080 × 1920"]]); opcoes("#paleta", Object.entries(PALETAS).map(([k, p]) => [k, p.nome]));
  // Nicho troca só o conteúdo: as cores, a fonte e as peças que a pessoa mexeu continuam.
  $("#nicho").onchange = e => { const n = e.target.value; mudar(p => ({ ...p, nicho: n, paginas: p.paginas.map((g, i) => remontar(g, { de: p.formato, para: p.formato, conteudo: NICHOS[n].paginas[i][1] })) })); };
  $("#formato").onchange = e => { const f = e.target.value; mudar(p => ({ ...p, formato: f, paginas: p.paginas.map(g => remontar(g, { de: p.formato, para: f })) })); };
  $("#paleta").onchange = e => { const v = e.target.value; mudar(p => ({ ...p, paleta: v })); };
  $("#desfazer").onclick = () => desfazer(false); $("#refazer").onclick = () => desfazer(true);
  const salvar = (blob, nome) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $("#png").onclick = async () => salvar(await Desenho.baixarPng(post, atual), `pagina-${String(atual + 1).padStart(2, "0")}.png`);
  $("#json").onclick = () => salvar(new Blob([JSON.stringify(post, null, 2)], { type: "application/json" }), "post.json");
  $("#arquivo").onchange = e => {
    const f = e.target.files[0], troca = e.target.dataset.troca; delete e.target.dataset.troca; e.target.value = ""; if (!f) return;
    const r = new FileReader(); r.onload = () => { if (troca) return naPeca({ src: r.result }); const i = new Image(); i.onload = () => livre(Motor.peca("imagem", "livre", { x: 240, y: 300, w: 600, h: (600 * i.height) / i.width }, { nome: "foto", src: r.result })); i.src = r.result; }; r.readAsDataURL(f);
  };
  addEventListener("keydown", e => {
    if (/TEXTAREA|SELECT|INPUT/.test(e.target.tagName)) return; const el = peca(), k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
    if (cmd && k === "z") { e.preventDefault(); return desfazer(e.shiftKey); }
    if (!el) return;
    if (k === "delete" || k === "backspace") { e.preventDefault(); excluir(); }
    if (cmd && k === "d") { e.preventDefault(); livre({ ...el, x: el.x + 30, y: el.y + 30 }); }
    const s = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k], n = e.shiftKey ? 10 : 1;
    if (s && !el.travada) { e.preventDefault(); naPeca({ x: el.x + s[0] * n, y: el.y + s[1] * n }, "seta"); }
  });
  addEventListener("resize", pintar);
  /** Porta para testes e para outros agentes: ler e carregar o post como dados. */
  window.editor = { ler: () => clone(post), carregar: p => { post = p; atual = 0; escolhida = null; pintar(); }, ir: i => { atual = i; escolhida = null; pintar(); }, selecionar: id => { escolhida = id; pintar(); } };
  pintar(); document.body.dataset.pronto = "1";
})();
