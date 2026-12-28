import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSiteBrand, readSiteBrand, siteUrl, stylesheets } from "./brandSite";

const HTML = `<!doctype html><html><head><title>Início | Ana Souza Nutrição</title>
<meta name="description" content="Nutrição sem terrorismo &amp; com comida de verdade">
<meta name="theme-color" content="#0a7d5c">
<link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600&amp;family=Work+Sans&amp;display=swap">
<link rel="apple-touch-icon" href="/icon.png"><style>.btn{background:#0a7d5c}</style></head>
<body><img class="site-logo" src="/img/logo.svg" alt="Ana Souza"><img src="/img/logo-cliente.png" alt="logo parceiro">
<h1>Comer bem sem culpa nenhuma</h1><p>Atendo mulheres que cansaram de dieta.</p><script>var x="#ff00ff"</script>
<a href="https://www.instagram.com/p/abc/">post</a><a href="https://www.instagram.com/anasouzanutri/">Instagram</a></body></html>`;
const CSS = `:root{--brand:#0a7d5c;--wp--preset--color--vivid-red:#cf2e2e;} h1{font-family:"Fraunces",serif} body{font-family:'Work Sans',sans-serif;color:#222} .t{background:#f4a259}`;

test("lê nome, descrição, @, cores, fontes e logo de uma página", () => {
  const b = parseSiteBrand(HTML, CSS, "https://www.anasouzanutricao.com.br/");
  assert.equal(b.name, "Ana Souza Nutrição");
  assert.equal(b.description, "Nutrição sem terrorismo & com comida de verdade");
  assert.equal(b.handle, "@anasouzanutri");
  assert.equal(b.colors[0], "#0A7D5C");
  assert.ok(b.colors.includes("#F4A259") && !b.colors.includes("#CF2E2E") && !b.colors.includes("#FF00FF"), b.colors.join());
  assert.deepEqual(b.fonts.slice(0, 2), ["Fraunces", "Work Sans"]);
  assert.equal(b.logos[0], "https://www.anasouzanutricao.com.br/img/logo.svg");
  assert.match(b.text, /Comer bem sem culpa/);
  assert.deepEqual(stylesheets(HTML, "https://a.com.br/"), ["https://a.com.br/site.css"]);
});

test("aceita endereço sem https e recusa rede interna e redes sociais", async () => {
  assert.equal(siteUrl("minhamarca.com.br"), "https://minhamarca.com.br/");
  for (const bad of ["", "@ana", "localhost", "http://127.0.0.1/", "http://169.254.169.254/latest", "file:///etc/passwd", "10.0.0.1"]) assert.equal(siteUrl(bad), null, bad);
  await assert.rejects(readSiteBrand("instagram.com/ana"), /redes sociais/);
  await assert.rejects(readSiteBrand("http://192.168.0.1"), /endereço do site/);
});
