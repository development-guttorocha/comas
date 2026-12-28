import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { openPinned, parseSiteBrand, publicAddresses, readLimited, readSiteBrand, siteUrl, stylesheets } from "./brandSite";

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

test("recusa nome que aponta para a rede interna, mesmo misturado com um IP público", async () => {
  const to = (...list: string[]) => async () => list.map(address => ({ address, family: address.includes(":") ? 6 : 4 }));
  for (const inside of ["127.0.0.1", "10.0.0.5", "169.254.169.254", "::1", "::ffff:127.0.0.1", "fd00::1"]) {
    await assert.rejects(publicAddresses("https://troca.com.br/", to("93.184.216.34", inside)), /não permitido/, inside);
  }
  assert.equal((await publicAddresses("https://troca.com.br/", to("93.184.216.34"))).length, 1);
});

test("conecta só no IP já conferido, sem resolver o nome de novo, e mantém o Host", async () => {
  const server = createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html", "Content-Encoding": "gzip" });
    res.end(gzipSync(`${req.headers.host} ${"a".repeat(5000)}`));
  });
  await new Promise<void>(ok => server.listen(0, "127.0.0.1", ok));
  try {
    const { port } = server.address() as AddressInfo;
    // O domínio .invalid nunca existe no DNS: só chega ao servidor quem usa o endereço recebido.
    const open = () => openPinned(`http://marca.invalid:${port}/`, [{ address: "127.0.0.1", family: 4 }], {});
    const body = (await readLimited(await open(), 100_000)).toString();
    assert.ok(body.startsWith(`marca.invalid:${port} aaa`));
    assert.equal(body.length, `marca.invalid:${port} `.length + 5000);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
