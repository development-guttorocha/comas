import test from "node:test";
import assert from "node:assert/strict";
import { buildConcatTransferPlan } from "./concatBridge";
import type { ReelTrack } from "./tracks";
import type { ReelDoc } from "./types";

const track: ReelTrack = {
  id: "teste", src: "/reel/tracks/music.m4a", title: "Música", artist: "Autoral",
  bpm: 120, t0: 0.25, length: 20, sections: [],
};

test("converts Comas beat-based 9:16 scenes to editable Concat timeline seconds", () => {
  const reel: ReelDoc = {
    track: "teste", end: 16, title: "Caso teste", accent: "#000",
    scenes: [
      { id: "s1", at: 0, kind: "title", lines: ["Olá *mundo*", "Tudo bem?"], enter: "fade" },
      { id: "s2", at: 8, kind: "image", src: "/cases/foto.png", eyebrow: "Produto" },
    ],
  };
  const plan = buildConcatTransferPlan(reel, track);
  assert.deepEqual(plan.video, { width: 1080, height: 1920, rateNum: 30, rateDen: 1, canvas: "#111111" });
  assert.equal(plan.scenes[0]?.start, 0.25);
  assert.equal(plan.scenes[0]?.duration, 4);
  assert.equal(plan.scenes[0]?.title, "Olá mundo\nTudo bem?");
  assert.equal(plan.scenes[1]?.start, 4.25);
  assert.equal(plan.scenes[1]?.duration, 4);
  assert.equal(plan.scenes[1]?.imageSrc, "/cases/foto.png");
  assert.equal(plan.audioSrc, track.src);
  assert.ok(plan.warnings.some(x => x.includes("Transições")));
});

test("16:9 preserves orientation, handles texts, and flags complex comparisons", () => {
  const doc: ReelDoc = {
    track: "teste", end: 40, title: "Demo", accent: "#123",
    aspect: "16:9",
    scenes: [
      { id: "a", kind: "flow", at: 0, heading: "Etapas", nodes: [{ title: "A" }, { title: "B" }] },
      { id: "b", kind: "compare", at: 20, before: { src: "/before.jpg", label: "Antes" }, after: { src: "/after.jpg", label: "Depois" }, wipeAt: 5 },
    ],
  };
  const p = buildConcatTransferPlan(doc, track);
  assert.equal(p.video.width, 1920);
  assert.equal(p.video.height, 1080);
  assert.equal(p.scenes[0]?.title, "Etapas\nA\nB");
  assert.equal(p.scenes[1]?.imageSrc, "/before.jpg");
  assert.ok(p.warnings.some(x => x.includes("antes/depois")));
});

test("rejects invalid reels and tempo instead of writing malformed projects", () => {
  const blank: ReelDoc = { track: "teste", end: 0, title: "", accent: "", scenes: [] };
  assert.throws(() => buildConcatTransferPlan(blank, track), /sem cenas/);
  assert.throws(() => buildConcatTransferPlan({ ...blank, end: 9, scenes: [{ id: "a", kind: "end", at: 10, lines: ["fim"] }] }, track), /última cena/);
  assert.throws(() => buildConcatTransferPlan({ ...blank, end: 9, scenes: [{ id: "a", kind: "end", at: 0, lines: ["fim"] }] }, { ...track, bpm: 0 }), /Trilha/);
});
