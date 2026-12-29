import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import licensedCuts from "@/content/social/recortes.json";
import { CANVAS_SIZE } from "./canvas";
import { searchElements } from "./elementSearch";
import { pieceKeys, presetKeys, scanTemplates } from "./libraryScan";
import { OBJECT_GROUPS, OBJECT_LIBRARY, placePiece } from "./objectLibrary";
import { studioResources, studioResourceUrl } from "./resources";
import { STARTER_TEMPLATES } from "./starterTemplates";

const urls = new Set(OBJECT_LIBRARY.flatMap(o => (o.kind === "image" ? [studioResourceUrl(o.asset)] : [])));
/** Recortes de fotos do Pexels e do Unsplash: entram nos modelos, nunca soltos. */
const licensed = new Set(licensedCuts.map(c => `/studio-resources/recortes/${c.id}.webp`));

test("recorte com licença só para a arte não aparece solto", () => {
  assert.ok(licensed.size);
  for (const url of licensed) assert.ok(!urls.has(url), url);
});

test("todo objeto tem id único, nome e arquivo", () => {
  assert.equal(new Set(OBJECT_LIBRARY.map(o => o.id)).size, OBJECT_LIBRARY.length);
  for (const o of OBJECT_LIBRARY) assert.ok(o.label.trim() && o.group.trim(), o.id);
  for (const url of urls) assert.ok(existsSync(`public${url}`), url);
});

test("toda imagem das pastas de objetos está na biblioteca", () => {
  for (const folder of ["ideias", "objetos", "recortes"])
    for (const file of readdirSync(`public/studio-resources/${folder}`)) {
      const url = `/studio-resources/${folder}/${file}`;
      assert.ok(urls.has(url) || licensed.has(url), url);
    }
});

test("tudo que um modelo usa pode ser pego solto: imagem na biblioteca, peça no painel ou na biblioteca", () => {
  const { pieces, images } = scanTemplates();
  const photos = new Set(studioResources.assets.map(a => studioResourceUrl(a)));
  for (const src of images) assert.ok(urls.has(src) || photos.has(src) || licensed.has(src), src);
  const ids = new Set(OBJECT_LIBRARY.map(o => o.id));
  for (const p of pieces) assert.ok(ids.has(`peca/${p.key}`), p.key);
});

test("peça que o painel já oferece não se repete na biblioteca", () => {
  const known = presetKeys();
  for (const o of OBJECT_LIBRARY) if (o.id.startsWith("peca/") && o.kind === "piece") assert.ok(pieceKeys(o.el).some(k => !known.has(k)), o.id);
  // Um pacote sozinho traz só o que é dele.
  assert.ok(scanTemplates(STARTER_TEMPLATES.filter(t => t.family === "costura")).pieces.some(p => p.key === "fabric:poa"));
});

test("a peça entra com id próprio e dentro da página em todos os formatos", () => {
  for (const o of OBJECT_LIBRARY) {
    if (o.kind !== "piece") continue;
    for (const aspect of ["carousel", "square", "story"] as const) {
      const el = placePiece(o.el, aspect);
      const { width, height } = CANVAS_SIZE[aspect];
      assert.notEqual(el.id, o.el.id);
      assert.equal(el.role, "free");
      assert.ok(el.x >= 0 && el.y >= 0 && el.x + el.w <= width + 1 && el.y + el.h <= height + 1, `${o.id} ${aspect}`);
    }
  }
});

test("a busca acha o objeto em cada tipo que ele tem", () => {
  const sections = (q: string) => searchElements(q, 100).filter(g => g.group === "Objetos").flatMap(g => g.hits).map(h => h.section);
  const groups = sections("cupcake");
  for (const g of ["Objetos 3D", "Adesivos", "Retícula"]) assert.ok(groups.includes(g), g);
  assert.ok(sections("cachorro").includes("Recortes"));
  assert.ok(OBJECT_GROUPS.includes("Cenas 3D"));
});
