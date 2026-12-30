import assert from "node:assert/strict";
import test from "node:test";
import { modelCovers, postCoverUrl, templateCoverArt, templateCoverUrl } from "./coverArt";
import { coverMayFetch, inTurn } from "./coverRender";
import { bestTemplates } from "./nicheRanking";
import { NICHES } from "./niches";
import { DEFAULT_SOCIAL_THEME } from "./presets";
import { STARTER_TEMPLATES } from "./starterTemplates";

const id = STARTER_TEMPLATES[0]!.id;
const brand = { ...DEFAULT_SOCIAL_THEME, handle: "@marca", useInPosts: true };

test("todo modelo tem capa, nos textos originais e num nicho", () => {
  for (const t of STARTER_TEMPLATES) {
    assert.ok(templateCoverArt(t.id, "original", null)?.slide, t.id);
    assert.ok(templateCoverArt(t.id, "geral", null)?.slide, t.id);
  }
});

test("a mesma capa gera sempre o mesmo conteúdo, para a imagem guardada ser achada", () => {
  for (const t of STARTER_TEMPLATES) {
    assert.equal(JSON.stringify(templateCoverArt(t.id, "geral", null)), JSON.stringify(templateCoverArt(t.id, "geral", null)), t.id);
  }
});

test("modelo ou nicho desconhecido não tem capa", () => {
  assert.equal(templateCoverArt("nao-existe", "original", null), null);
  assert.equal(templateCoverArt(id, "nao-existe", null), null);
});

test("sem a marca ligada a imagem é a mesma em todos os espaços", () => {
  assert.deepEqual(templateCoverArt(id, "original", { ...brand, useInPosts: false }), templateCoverArt(id, "original", null));
  assert.equal(templateCoverUrl(id, "original", { ...brand, useInPosts: false }), templateCoverUrl(id, "original", DEFAULT_SOCIAL_THEME));
});

test("mudar a marca ou o post muda o endereço", () => {
  assert.notEqual(templateCoverUrl(id, "original", brand), templateCoverUrl(id, "original", { ...brand, handle: "@outra" }));
  const post = { id: "p", updatedAt: "2026-01-01" };
  assert.notEqual(postCoverUrl(post, brand), postCoverUrl({ ...post, updatedAt: "2026-01-02" }, brand));
});

test("o navegador do servidor não busca endereços internos", () => {
  const origin = "https://izibizi.app";
  for (const ok of ["https://izibizi.app/a.webp", "https://images.pexels.com/a.jpg", "data:image/png;base64,AA"]) assert.ok(coverMayFetch(ok, origin), ok);
  for (const no of ["http://169.254.169.254/latest", "https://127.0.0.1/", "https://2130706433/", "https://[::1]/", "https://db.internal/", "https://localhost/", "file:///etc/passwd", "https://a.com:8443/"]) {
    assert.equal(coverMayFetch(no, origin), false, no);
  }
});

test("a geração em lotes cobre todos os modelos em todos os nichos e começa pelos indicados", () => {
  const covers = new Set(modelCovers().map(art => JSON.stringify(art)));
  for (const t of STARTER_TEMPLATES) for (const niche of ["original", "geral", "moda"]) {
    assert.ok(covers.has(JSON.stringify(templateCoverArt(t.id, niche, null))), `${t.id} em ${niche}`);
  }
  const first = bestTemplates(NICHES[0], "carousel", 1)[0]!;
  assert.deepEqual(modelCovers()[0], templateCoverArt(first.id, NICHES[0]!.id, null));
});

test("na fila do gerador, quem tem prazo desiste sem fazer o trabalho e não prende a vez dos outros", async () => {
  let free = () => {};
  const held = new Promise<void>(resolve => { free = resolve; });
  const busy = [1, 2, 3].map(n => inTurn(() => held.then(() => n)));
  let worked = false;
  assert.equal(await inTurn(async () => { worked = true; return 4; }, 20), null);
  assert.equal(worked, false);
  const patient = inTurn(async () => 5);
  free();
  assert.deepEqual(await Promise.all([...busy, patient]), [1, 2, 3, 5]);
  assert.equal(await inTurn(async () => 6, 20), 6);
});
