import assert from "node:assert/strict";
import test from "node:test";
import { reconcileServerMutationState } from "./editorState";
import { createHistory, pushHistory, redoHistory, undoHistory } from "./history";
import { BLOCK_REGISTRY, ctaFieldPatch, duplicateBlock, insertBlock, moveBlockById, readCtaField, reorderBlockById, setBlockVariant, toggleBlockHidden } from "./registry";
import { createDefaultSiteThemeConfig, normalizeSiteDocumentV2 } from "./schema";
import { applyThemePresetToConfig, resolveSiteThemeTokens } from "./theme";
import { auditSiteDocumentWhatsApp } from "./whatsapp";

const initial = normalizeSiteDocumentV2({ name: "Página", slug: "home" });

test("tirar do ar mantém o conteúdo local ainda não salvo", () => {
  const currentDoc = { ...initial, name: "Título digitado" };
  const result = reconcileServerMutationState({
    action: "unpublish", currentDoc, serverDoc: initial,
    dirtyAtStart: true, currentDirty: true, editVersionAtStart: 1, currentEditVersion: 1,
  });
  assert.deepEqual(result, { doc: currentDoc, dirty: true, syncedWithServer: false });
});

test("publicar mantém edições feitas durante a requisição", () => {
  const currentDoc = { ...initial, name: "Edição posterior" };
  const result = reconcileServerMutationState({
    action: "publish", currentDoc, serverDoc: initial,
    dirtyAtStart: true, currentDirty: true, editVersionAtStart: 1, currentEditVersion: 2,
  });
  assert.deepEqual(result, { doc: currentDoc, dirty: true, syncedWithServer: false });
});

test("duplicar, reordenar, mudar variante e ocultar mantêm identidades distintas após salvar", () => {
  const first = insertBlock(initial, "content");
  const second = duplicateBlock(first.doc, first.block.id);
  assert.ok(second.block);
  assert.notEqual(first.block.id, second.block.id);
  const moved = moveBlockById(second.doc, second.block.id, "up");
  const changed = setBlockVariant(moved, second.block.id, "split");
  const persisted = normalizeSiteDocumentV2(toggleBlockHidden(changed, first.block.id));
  assert.deepEqual(persisted.blocks.map(({ id, variant, hidden }) => [id, variant, Boolean(hidden)]), [
    [second.block.id, "split", false],
    [first.block.id, first.block.variant, true],
  ]);
});

test("histórico agrupa digitação e desfaz e refaz as mudanças de tema", () => {
  const base = createDefaultSiteThemeConfig();
  const custom = applyThemePresetToConfig(base, "brand");
  assert.equal(custom.useBrandPalette, true);
  const first = { ...initial, name: "No" };
  const second = { ...initial, name: "Novo" };
  let history = pushHistory(createHistory(initial), first, { coalesceKey: "name", now: 100 });
  history = pushHistory(history, second, { coalesceKey: "name", now: 200 });
  history = pushHistory(history, { ...second, theme: custom });
  assert.equal(undoHistory(history).present, second);
  assert.equal(undoHistory(undoHistory(history)).present, initial);
  assert.equal(redoHistory(undoHistory(history)).present.theme, custom);
  assert.ok(resolveSiteThemeTokens(custom).contrastPrimaryOnBg > 1);
});

const offerItems = BLOCK_REGISTRY.offers.fields.find(field => field.path === "items")!;
const offerCta = offerItems.itemFields!.find(field => field.kind === "cta")!;

test("editar o botão de uma oferta chega ao documento salvo", () => {
  const { doc, block } = insertBlock(initial, "offers");
  assert.equal(block.type, "offers");
  if (block.type !== "offers") return;
  const item = block.props.items[0]!;
  assert.equal(readCtaField(offerCta, item).label, "Saber mais");
  const edited = { ...item, ...ctaFieldPatch(offerCta, { label: "Comprar", href: "https://loja.com/x" }) };
  const saved = normalizeSiteDocumentV2({
    ...doc, blocks: [{ ...block, props: { ...block.props, items: [edited] } }],
  }).blocks[0]!;
  assert.ok(saved.type === "offers");
  assert.deepEqual(
    [saved.props.items[0]!.ctaLabel, saved.props.items[0]!.ctaHref, saved.props.items[0]!.whatsappMessage],
    ["Comprar", "https://loja.com/x", undefined],
  );
});

test("oferta recém-adicionada, ainda vazia, não quebra o aviso de WhatsApp", () => {
  const { doc, block } = insertBlock(initial, "offers");
  const blocks = [{ ...block, props: { ...block.props, items: [{ id: "novo", ...offerItems.newItem }] } }] as typeof doc.blocks;
  assert.deepEqual(auditSiteDocumentWhatsApp({ ...doc, blocks }, "").unconfiguredLocations, ['Oferta "sem título"']);
});

test("a capa continua abrindo a página ao reordenar", () => {
  let doc = insertBlock(initial, "hero").doc;
  const content = insertBlock(doc, "content");
  const faq = insertBlock(content.doc, "faq");
  doc = faq.doc;
  const [hero] = doc.blocks;
  assert.equal(reorderBlockById(doc, faq.block.id, hero!.id, "before"), doc);
  assert.equal(moveBlockById(doc, hero!.id, "down"), doc);
  assert.deepEqual(reorderBlockById(doc, faq.block.id, hero!.id, "after").blocks.map(b => b.type), ["hero", "faq", "content"]);
  assert.deepEqual(reorderBlockById(doc, content.block.id, faq.block.id, "after").blocks.map(b => b.type), ["hero", "faq", "content"]);
});
