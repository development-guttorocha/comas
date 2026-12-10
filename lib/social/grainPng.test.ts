import assert from "node:assert/strict";
import test from "node:test";
import { inflateSync } from "node:zlib";
import { encodeGrayAlphaPng, GRAIN_TILE, photoGrainUrl } from "./grainPng";

test("encodeGrayAlphaPng writes a valid PNG that zlib can read back", () => {
  const px = Uint8Array.from([0, 10, 255, 20, 128, 30, 64, 40]);
  const png = Buffer.from(encodeGrayAlphaPng(2, 2, px));
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 2);
  assert.equal(png.readUInt32BE(20), 2);
  const idatLen = png.readUInt32BE(33);
  assert.equal(png.subarray(37, 41).toString("latin1"), "IDAT");
  const raw = inflateSync(png.subarray(41, 41 + idatLen));
  assert.deepEqual([...raw], [0, 0, 10, 255, 20, 0, 128, 30, 64, 40]);
});

test("photoGrainUrl is a deterministic tile with dark and light specks", () => {
  const url = photoGrainUrl();
  assert.equal(url, photoGrainUrl());
  const b64 = url.match(/base64,([^"]+)"/)![1]!;
  const png = Buffer.from(b64, "base64");
  assert.equal(png.readUInt32BE(16), GRAIN_TILE);
  const idatLen = png.readUInt32BE(33);
  const raw = inflateSync(png.subarray(41, 41 + idatLen));
  assert.equal(raw.length, (GRAIN_TILE * 2 + 1) * GRAIN_TILE);
  let dark = 0, light = 0;
  for (let i = 1; i < GRAIN_TILE * 2; i += 2) (raw[i] === 0 ? dark++ : light++);
  assert.ok(dark > 30 && light > 30);
});
