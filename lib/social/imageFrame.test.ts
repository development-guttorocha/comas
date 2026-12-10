import assert from "node:assert/strict";
import test from "node:test";
import { cropLayout, frameRatio, readFocus } from "./imageFrame";

test("cropLayout covers the frame without stretching the cropped area", () => {
  // Crop of ratio 2:1 inside a square frame: the area grows to the frame's height and keeps 2:1.
  const crop = { x: 10, y: 20, w: 50, h: 40, r: 2 };
  const { region, image } = cropLayout({ w: 100, h: 100 }, crop, readFocus({}));
  assert.equal(region.height, 100);
  assert.equal(region.width, 200);
  assert.equal(region.left, -50); // centred
  assert.equal(region.width / region.height, crop.r);
  // The whole photo is scaled so that the crop fills the region.
  assert.equal(image.width, 400);
  assert.equal(image.height, 250);
  assert.equal(image.left, -40);
  assert.equal(image.top, -50);
});

test("cropLayout applies zoom and focus, and contain fits the area inside", () => {
  const crop = { x: 0, y: 0, w: 50, h: 50, r: 1 };
  const left = cropLayout({ w: 200, h: 100 }, crop, readFocus({ zoom: 2, focusX: 0, focusY: 100 }));
  assert.deepEqual({ ...left.region, left: left.region.left + 0 }, { left: 0, top: -300, width: 400, height: 400 });
  const fit = cropLayout({ w: 200, h: 100 }, crop, readFocus({}), "contain");
  assert.deepEqual(fit.region, { left: 50, top: 0, width: 100, height: 100 });
});

test("readFocus clamps and frameRatio discounts the border", () => {
  assert.deepEqual(readFocus({ zoom: 9, focusX: -5, focusY: 140 }), { zoom: 4, fx: 0, fy: 1 });
  assert.equal(frameRatio({ w: 120, h: 220, borderWidth: 10 }), 0.5);
});
