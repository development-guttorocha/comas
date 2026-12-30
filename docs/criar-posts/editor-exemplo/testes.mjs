/* Rodar: node testes.mjs   (precisa do Playwright com o Chromium). Abre o editor e confere o que o manual promete. */
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFileSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)("playwright");
const pasta = fileURLToPath(new URL(".", import.meta.url)), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
let falhas = 0; const erros = []; p.on("pageerror", e => erros.push(e.message));
const ok = (nome, certo, extra = "") => { if (!certo) falhas++; console.log(`${certo ? "ok   " : "FALHA"} ${nome}${certo ? "" : ` ${extra}`}`); };
const abre = async () => { await p.goto(pathToFileURL(`${pasta}index.html`).href); await p.waitForSelector("body[data-pronto]"); };
await abre();

const avisos = await p.evaluate(() => { const r = []; for (const n in NICHOS) for (const f in Motor.FORMATOS) for (const c in Motor.PALETAS) novoPost(n, f, c).paginas.forEach((g, i) => Motor.revisar(g, f, c).forEach(a => r.push(`${n}/${f}/${c}/${i + 1} ${a}`))); return r; });
ok("todo nicho, formato e paleta passa na revisão (162 páginas)", !avisos.length, avisos.slice(0, 8).join(" | "));

const longos = await p.evaluate(() => {
  const r = [], c = { titulo: "Quando a agenda enche depressa ninguém confere se existe alguma estrutura embaixo", texto: "Um texto de apoio bem mais comprido do que o previsto, do tipo que a pessoa cola de outro lugar sem pensar no espaço.", botao: "Mande para alguém que precisa ler isso", rotulo0: "Do jeito antigo", lado0: "Um lado explicado com muito mais palavras do que cabem.", rotulo1: "Do jeito novo", lado1: "O outro lado também veio comprido demais para a coluna.", itens: "Um item de lista bem mais comprido que o previsto\nOutro item também comprido de propósito\nMais um item que passa da linha com folga" };
  for (const l in Motor.LAYOUTS) for (const f in Motor.FORMATOS) { const t = Motor.LAYOUTS[l].serve[0], tem = { capa: ["titulo", "texto"], passo: ["titulo", "texto"], lista: ["titulo", "itens"], comparar: ["titulo", "rotulo0", "lado0", "rotulo1", "lado1"], fecho: ["titulo", "texto", "botao"] }[t]; const g = Motor.novaPagina(l, Object.fromEntries(tem.map(k => [k, c[k]])), f); Motor.revisar(g, f, "baralho").filter(a => !/palavras/.test(a)).forEach(a => r.push(`${l}/${f} ${a}`)); }
  return r;
});
ok("texto comprido não vaza nem encosta em nada", !longos.length, longos.join(" | "));

const ler = () => p.evaluate(() => editor.ler()), acha = (d, n, papel, parte = 0) => d.paginas[n].elementos.find(e => e.papel === papel && e.parte === parte);
const centro = async id => { const c = await p.locator(`#arte [data-id="${id}"]`).boundingBox(); return [c.x + c.width / 2, c.y + c.height / 2]; };
let d = await ler(), t = acha(d, 0, "texto");
await p.mouse.click(...(await centro(t.id))); await p.getByRole("button", { name: "Cor destaque" }).click();
await p.mouse.dblclick(...(await centro(t.id))); await p.fill("#campo", "Texto trocado na arte."); await p.keyboard.press("Escape");
d = await ler(); ok("texto editado na arte vai para o conteúdo", d.paginas[0].conteudo.texto === "Texto trocado na arte.", d.paginas[0].conteudo.texto);
const g = acha(d, 0, "titulo", 1);
await p.evaluate(id => editor.selecionar(id), g.id); await p.mouse.dblclick(...(await centro(g.id)).map((v, i) => v - (i ? 20 : 0))); await p.fill("#campo", "rápido demais outra vez"); await p.keyboard.press("Escape");
d = await ler(); const partes = d.paginas[0].elementos.filter(e => e.papel === "titulo").map(e => e.texto);
ok("título editado é quebrado de novo", partes.join(" ") === d.paginas[0].conteudo.titulo && !(await p.evaluate(() => Motor.revisar(editor.ler().paginas[0], "retrato", "baralho").length)), partes.join("/"));
await p.evaluate(() => editor.selecionar(null)); await p.getByRole("button", { name: "Texto", exact: true }).click();
await p.evaluate(() => editor.selecionar(null)); await p.getByRole("button", { name: "Objeto inclinado" }).click();
d = await ler(); t = acha(d, 0, "texto"); ok("trocar o desenho mantém texto, cor e peça livre", d.paginas[0].layout === "torto" && t.cor === "destaque" && t.texto === "Texto trocado na arte." && d.paginas[0].elementos.some(e => e.papel === "livre"));
await p.selectOption("#nicho", "confeitaria"); d = await ler(); ok("trocar o nicho muda o texto e mantém a cor", acha(d, 0, "texto").texto.startsWith("Sem preço") && acha(d, 0, "texto").cor === "destaque");
await p.selectOption("#formato", "story"); d = await ler(); ok("trocar o formato mantém a cor", d.formato === "story" && acha(d, 0, "texto").cor === "destaque");
for (let i = 0; i < 3; i++) await p.click("#desfazer"); d = await ler(); ok("desfazer volta três passos", d.formato === "retrato" && d.nicho === "marketing" && d.paginas[0].layout === "capa");

await abre(); d = await ler(); const foto = acha(d, 2, "foto"); await p.evaluate(() => editor.ir(2)); const [x, y] = await centro(foto.id);
await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 40, y - 60, { steps: 8 }); await p.mouse.up();
let d2 = await ler(), f2 = acha(d2, 2, "foto"); ok("arrastar move a peça", f2.y < foto.y - 40, `${foto.y} ${f2.y}`); await p.click("#desfazer"); d2 = await ler(); ok("um arrasto é um passo só de desfazer", acha(d2, 2, "foto").y === foto.y);
await p.evaluate(id => editor.selecionar(id), foto.id); await p.keyboard.press("Delete"); await p.evaluate(() => editor.selecionar(null)); await p.selectOption("#nicho", "financas"); d2 = await ler(); ok("peça apagada continua apagada", !acha(d2, 2, "foto"));

await abre(); const [baixa] = await Promise.all([p.waitForEvent("download"), p.click("#png")]); const png = readFileSync(await baixa.path()); ok("PNG com 1080 × 1350", png.readUInt32BE(16) === 1080 && png.readUInt32BE(20) === 1350); writeFileSync(`${process.env.SAIDA || pasta}/pagina-01.png`, png);
ok("nenhum erro no console", !erros.length, erros.join(" | "));
await b.close(); console.log(falhas ? `${falhas} falha(s)` : "Tudo certo"); process.exit(falhas ? 1 : 0);
