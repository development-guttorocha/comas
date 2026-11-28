import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { applyAlpha, imageTensor, normalizeMask } from "../../public/background-removal/mask.mjs";

test("U²-Net input uses planar RGB and ignores alpha", () => {
  const rgba = Uint8Array.of(255, 128, 64, 0, 0, 64, 128, 255);
  const tensor = imageTensor(rgba);
  assert.equal(tensor.length, 6);
  assert.ok(Math.abs(tensor[0] - (1 - 0.485) / 0.229) < 1e-6);
  assert.ok(Math.abs(tensor[2] - (128 / 255 - 0.456) / 0.224) < 1e-6);
  assert.ok(Math.abs(tensor[5] - (128 / 255 - 0.406) / 0.225) < 1e-6);
  assert.ok(imageTensor(Uint8Array.of(0, 0, 0, 255)).every(Number.isFinite));
});

test("mask normalization rejects flat, malformed and non-finite predictions", () => {
  assert.deepEqual([...normalizeMask([0.25, 0.5, 0.75], 3, 1)], [0, 0.5, 1]);
  assert.throws(() => normalizeMask([0, Number.NaN], 2, 1));
  assert.throws(() => normalizeMask([0, 0], 2, 1));
  assert.throws(() => normalizeMask([0, 1], 1, 1));
});

test("mask resampling multiplies existing alpha and preserves RGB in a PNG", async () => {
  const rgba = Uint8ClampedArray.of(70, 80, 90, 255, 71, 81, 91, 128, 72, 82, 92, 255);
  const output = applyAlpha(rgba, 3, 1, Float32Array.of(0, 1), 2, 1);
  const buffer = await sharp(Buffer.from(output), { raw: { width: 3, height: 1, channels: 4 } }).png().toBuffer();
  const { data, info } = await sharp(buffer).raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.channels, 4);
  assert.deepEqual([...data], [70, 80, 90, 0, 71, 81, 91, 64, 72, 82, 92, 255]);
});
