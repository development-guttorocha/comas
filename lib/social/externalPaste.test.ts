import assert from "node:assert/strict";
import { test } from "node:test";
import { CANVAS_SIZE, imageEl, textEl } from "./canvas";
import { clipboardTextFor, pasteAction, pastedTextElement, photoBox, photoDropTarget } from "./externalPaste";

test("a cópia mais recente é a que vale", () => {
  const base = { imageCount: 0, types: ["text/plain"], copied: "Olá" };
  assert.deepEqual(pasteAction({ ...base, text: "Olá\r\n" }), { kind: "elements" });
  assert.deepEqual(pasteAction({ ...base, text: "de outro lugar" }), { kind: "text", text: "de outro lugar" });
  assert.deepEqual(pasteAction({ ...base, text: "", imageCount: 1, types: ["Files"] }), { kind: "images" });
  assert.equal(pasteAction({ imageCount: 0, types: [], text: " ", copied: null }), null);
});

test("arquivo copiado do computador entra como imagem; Word entra como texto", () => {
  assert.deepEqual(pasteAction({ imageCount: 1, types: ["text/plain", "Files"], text: "foto.png", copied: null }), { kind: "images" });
  assert.deepEqual(pasteAction({ imageCount: 1, types: ["text/plain", "text/rtf", "Files"], text: "Parágrafo", copied: null }), { kind: "text", text: "Parágrafo" });
});

test("elemento sem texto também é reconhecido na volta", () => {
  assert.equal(clipboardTextFor([textEl("free", "Oi", { x: 0, y: 0, w: 9, h: 9 })]), "Oi");
  assert.match(clipboardTextFor([imageEl("free", "/a.png", { x: 0, y: 0, w: 9, h: 9 })]), /1 elemento copiado/);
});

test("texto e foto colados cabem na página", () => {
  const { width, height } = CANVAS_SIZE.carousel;
  const long = pastedTextElement("palavra ".repeat(150), "carousel");
  assert.ok(long.y >= 0 && long.y + long.h <= height);
  const box = photoBox({ width: 4000, height: 1000 }, "carousel", { x: width, y: 0 });
  assert.ok(box.x + box.w <= width && box.y >= 0);
  assert.ok(Math.abs(box.w / box.h - 4) < 0.05);
});

test("soltar troca a foto do modelo, mas não a foto livre nem o fundo", () => {
  const { width, height } = CANVAS_SIZE.carousel;
  const frame = { x: 100, y: 100, w: 300, h: 300 };
  const at = { x: 200, y: 200 };
  const model = imageEl("image", "/a.png", frame);
  assert.equal(photoDropTarget([model], at, "carousel")?.id, model.id);
  assert.equal(photoDropTarget([imageEl("free", "/a.png", frame)], at, "carousel"), null);
  assert.ok(photoDropTarget([imageEl("free", "", frame)], at, "carousel"));
  assert.equal(photoDropTarget([imageEl("image", "/a.png", { x: 0, y: 0, w: width, h: height })], at, "carousel"), null);
  assert.equal(photoDropTarget([model], { x: 900, y: 900 }, "carousel"), null);
});
