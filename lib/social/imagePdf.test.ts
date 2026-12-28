import assert from "node:assert/strict";
import { test } from "node:test";
import { pdfFromJpegs } from "./imagePdf";

test("cada entrada do índice aponta para o objeto certo", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0x00, 0x80, 0xff, 0xd9]);
  const text = Buffer.from(pdfFromJpegs([
    { jpeg, width: 1080, height: 1350 },
    { jpeg, width: 1080, height: 1350 },
  ])).toString("latin1");
  assert.match(text, /\/Count 2 /);
  assert.match(text, /\/MediaBox \[0 0 810 1012\.5\]/);
  const xref = Number(text.match(/startxref\n(\d+)/)![1]);
  assert.ok(text.slice(xref).startsWith("xref\n0 9\n"));
  const offsets = [...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map(m => Number(m[1]));
  assert.equal(offsets.length, 8);
  offsets.forEach((offset, i) => assert.ok(text.slice(offset).startsWith(`${i + 1} 0 obj`)));
});

test("sem páginas, avisa", () => {
  assert.throws(() => pdfFromJpegs([]));
});
