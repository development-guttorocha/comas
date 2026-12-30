import assert from "node:assert/strict";
import test from "node:test";
import { ELEMENT_DOCK_GROUPS, ELEMENT_PRESETS } from "./canvas";
import { frameRatio } from "./imageFrame";
import { PHOTO_MASKS, phoneGeometry, photoArea, photoMaskPath, photoMaskSvg, photoMaskUrl, readPhotoMask } from "./photoMask";

/** Todos os números (x,y) de um caminho SVG simples. */
function coords(d: string): number[] {
  return (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}

test("every photo mask draws a closed path that stays inside the frame", () => {
  for (const { id } of PHOTO_MASKS) {
    for (const [w, h] of [[400, 400], [300, 700], [900, 240]] as const) {
      const d = photoMaskPath(id, w, h);
      assert.match(d, /^M/, id);
      assert.match(d, /Z$/, id);
      // Arcs carry flags (0/1) besides coordinates; every number must still fit the frame.
      for (const v of coords(d)) assert.ok(v >= -0.01 && v <= Math.max(w, h) + 0.01, `${id} ${w}x${h}: ${v}`);
    }
  }
});

test("circle keeps its proportion while oval fills the frame", () => {
  assert.equal(photoMaskPath("circle", 300, 500), "M0,250 A150,150 0 1 1 300,250 A150,150 0 1 1 0,250 Z");
  assert.equal(photoMaskPath("oval", 300, 500), "M0,250 A150,250 0 1 1 300,250 A150,250 0 1 1 0,250 Z");
});

test("arch has a round top and a flat bottom", () => {
  assert.equal(photoMaskPath("arch", 400, 600), "M0,600 V200 A200,200 0 0 1 400,200 V600 Z");
  // Frame lower than half its width: the top becomes half an ellipse as tall as the frame.
  assert.equal(photoMaskPath("arch", 400, 100), "M0,100 V100 A200,100 0 0 1 400,100 V100 Z");
});

test("phone screen sits inside the bezel, and borderWidth sets the bezel", () => {
  const auto = phoneGeometry(480, 960);
  assert.equal(auto.bezel, Math.round(480 * 0.045));
  assert.deepEqual(auto.screen, { left: auto.bezel, top: auto.bezel, width: 480 - auto.bezel * 2, height: 960 - auto.bezel * 2 });
  assert.ok(auto.notch.top > auto.bezel && auto.notch.left + auto.notch.width < 480);
  const thick = phoneGeometry(480, 960, 40);
  assert.equal(thick.bezel, 40);
  // Never thicker than a quarter of the short side.
  assert.equal(phoneGeometry(480, 960, 500).bezel, 120);
  assert.match(photoMaskPath("phone", 480, 960, 40), /^M\d/);
});

test("photo area and crop ratio follow the shape", () => {
  assert.deepEqual(photoArea({ w: 500, h: 400, borderWidth: 20 }), { w: 460, h: 360 });
  assert.deepEqual(photoArea({ w: 500, h: 400, borderWidth: 20, mask: "heart" }), { w: 500, h: 400 });
  assert.deepEqual(photoArea({ w: 480, h: 960, borderWidth: 40, mask: "phone" }), { w: 400, h: 880 });
  assert.equal(frameRatio({ w: 480, h: 960, borderWidth: 40, mask: "phone" }), 400 / 880);
  assert.equal(frameRatio({ w: 500, h: 400, borderWidth: 20 }), 460 / 360);
});

test("mask svg is a self-contained data url", () => {
  const svg = photoMaskSvg("star", 200, 100);
  assert.match(svg, /^<svg xmlns='http:\/\/www\.w3\.org\/2000\/svg' width='200' height='100'/);
  assert.ok(!svg.includes('"'));
  assert.match(photoMaskUrl("heart", 10, 10), /^url\("data:image\/svg\+xml;utf8,%3Csvg/);
});

test("readPhotoMask ignores unknown values", () => {
  assert.equal(readPhotoMask("heart"), "heart");
  assert.equal(readPhotoMask("square"), undefined);
  assert.equal(readPhotoMask(undefined), undefined);
});

test("photo presets live in the Fotos dock group and start empty with their shape", () => {
  const fotos = ELEMENT_DOCK_GROUPS.find(g => g.id === "fotos");
  assert.deepEqual(fotos?.presets, ["foto-circulo", "foto-arco", "celular-foto", "janela-navegador"]);
  const masks = fotos!.presets.map(id => {
    const el = ELEMENT_PRESETS.find(p => p.id === id)!.make("carousel");
    assert.equal(el.type, "image");
    assert.equal(el.type === "image" && el.src, "");
    return el.type === "image" ? el.mask : undefined;
  });
  assert.deepEqual(masks, ["circle", "arch", "phone", "browser"]);
});
