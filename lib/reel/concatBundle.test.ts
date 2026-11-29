import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { buildConcatBundle, isValidConcatAssetUrl } from "./concatBundle";
import type { ReelDoc } from "./types";
import type { ReelTrack } from "./tracks";

const track: ReelTrack = {
  id: "track1", src: "/songs/song.m4a", bpm: 120, t0: 0.25,
  title: "Original", artist: "Autor", length: 16, sections: [],
};

const reel: ReelDoc = {
  title: "Reel de teste", track: "track1", end: 10, accent: "#fff",
  aspect: "9:16",
  scenes: [
    { kind: "title", id: "1", at: 0, lines: ["Testando"], image: "/images/hero.png" },
    { kind: "screens", id: "2", at: 5, title: "Duas telas", shots: [], boards: [
      { src: "/images/hero.png", focus: "left" },
      { src: "/images/second.webp", focus: "right" },
    ] },
  ],
};

const fakeAsset = async (url: string) => {
  const contentType = url.endsWith(".m4a") ? "audio/mp4" :
    url.endsWith(".webp") ? "image/webp" : "image/png";
  return { data: new TextEncoder().encode("fixture:" + url), contentType };
};

test("portable bundle includes reel, all local media and audio, and an editable Concat plan", async () => {
  const result = await buildConcatBundle(reel, track, fakeAsset);
  assert.equal(result.included, 3); // shared hero must be deduplicated
  assert.deepEqual(result.missing, []);
  const zip = await JSZip.loadAsync(result.data);
  const names = Object.keys(zip.files);
  assert.ok(names.includes("reel.json"));
  assert.ok(names.includes("content/reel-tracks.json"));
  assert.ok(names.includes("concat-plan.json"));
  assert.ok(names.includes("COMO-IMPORTAR.txt"));
  assert.ok(names.includes("public/media/001.png"));
  assert.ok(names.includes("public/media/002.webp"));
  assert.ok(names.includes("public/media/003.m4a"));
  const cloned: ReelDoc = JSON.parse(await zip.file("reel.json")!.async("string"));
  assert.equal(cloned.scenes[0]?.kind === "title" ? cloned.scenes[0].image : "", "/media/001.png");
  assert.deepEqual(reel.scenes[0]?.kind === "title" ? reel.scenes[0].image : "", "/images/hero.png");
  const t: ReelTrack[] = JSON.parse(await zip.file("content/reel-tracks.json")!.async("string"));
  assert.equal(t[0]?.src, "/media/003.m4a");
  const manifest = JSON.parse(await zip.file("manifest.json")!.async("string"));
  assert.equal(manifest.version, 1);
  assert.equal(manifest.missing.length, 0);
});

test("signed URL query tokens are never stored in the bundle, even when an asset cannot be loaded", async () => {
  const signed = "https://project.supabase.co/storage/v1/object/sign/test.png?token=SENSITIVE";
  const next: ReelDoc = {
    ...reel,
    scenes: [{ kind: "title", id: "signed", at: 0, lines: ["Testando"], image: signed }],
  };
  const result = await buildConcatBundle(next, track, async src => {
    if (src === signed) throw new Error("CORS");
    return fakeAsset(src);
  });
  const zip = await JSZip.loadAsync(result.data);
  assert.equal(result.missing.length, 1);
  assert.ok(result.missing[0]?.includes("/test.png"));
  for (const name of ["manifest.json", "reel.json", "concat-plan.json"]) {
    assert.equal((await zip.file(name)!.async("string")).includes("SENSITIVE"), false);
  }
  const out = JSON.parse(await zip.file("reel.json")!.async("string"));
  assert.equal(out.scenes[0].image, "");
  assert.equal(next.scenes[0]?.kind === "title" ? next.scenes[0].image : "", signed);
});

test("derived MP4 URLs are never leaked through the transfer package", async () => {
  const next: ReelDoc = {
    ...reel,
    advancedRenders: [{
      id: "old", editor: "concat", name: "private.mp4", size: 10000,
      url: "https://my-private-cdn.example.com/video.mp4?token=DO_NOT_SHARE",
      createdAt: new Date().toISOString(),
    }],
  };
  const result = await buildConcatBundle(next, track, fakeAsset);
  const zip = await JSZip.loadAsync(result.data);
  const serialized = await zip.file("reel.json")!.async("string");
  assert.equal(serialized.includes("DO_NOT_SHARE"), false);
  assert.equal(serialized.includes("advancedRenders"), false);
  assert.ok(next.advancedRenders?.length);
});

test("rejects traversal, credentials and unsupported URL schemes", () => {
  assert.equal(isValidConcatAssetUrl("/media/hero.png"), true);
  assert.equal(isValidConcatAssetUrl("/../private/secret.png"), false);
  assert.equal(isValidConcatAssetUrl("/%2e%2e/private/secret.png"), false);
  assert.equal(isValidConcatAssetUrl("/api/social/posts?session=1"), false);
  assert.equal(isValidConcatAssetUrl("//untrusted.site/file.png"), false);
  assert.equal(isValidConcatAssetUrl("https://user:password@site.com/photo.png"), false);
  assert.equal(isValidConcatAssetUrl("file:///etc/passwd"), false);
  assert.equal(isValidConcatAssetUrl("data:application/pdf;base64,xyz"), false);
  assert.equal(isValidConcatAssetUrl("https://example.com/photo.png"), true);
});

test("data and credential URLs cannot leak their payload into the manifest", async () => {
  const secret = "data:image/png;base64,SUPER_PRIVATE_BLOB";
  const next: ReelDoc = {
    ...reel,
    scenes: [{ id: "1", at: 0, kind: "title", lines: ["teste"], image: secret }],
  };
  const result = await buildConcatBundle(next, { ...track, src: "" }, fakeAsset);
  const zip = await JSZip.loadAsync(result.data);
  assert.equal((await zip.file("manifest.json")!.async("string")).includes("SUPER_PRIVATE_BLOB"), false);
  assert.equal((await zip.file("reel.json")!.async("string")).includes("SUPER_PRIVATE_BLOB"), false);
});

test("a broken reel is rejected before downloading any media", async () => {
  let loaded = 0;
  const bad: ReelDoc = { ...reel, end: 0 };
  await assert.rejects(() => buildConcatBundle(bad, track, async u => {
    loaded++;
    return fakeAsset(u);
  }), /Reel sem cenas/);
  assert.equal(loaded, 0);
});
