import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { SocialPost } from "./types";

test("local trash hides posts, preserves their contents, and purges them after 30 days", async () => {
  const cwd = process.cwd();
  const directory = await mkdtemp(path.join(os.tmpdir(), "comas-post-trash-"));
  const overrides = ["SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
  const previous = overrides.map(key => process.env[key]);

  try {
    for (const key of overrides) delete process.env[key];
    process.chdir(directory);
    const { listSocialState, listSocialTrash, saveSocialPost, setSocialPostTrashed } = await import("./store");
    const post: SocialPost = {
      id: "trash-test",
      title: "Post para teste",
      caption: "Legenda original",
      format: "studio_doc",
      status: "in_review",
      slides: [],
      createdAt: "",
      updatedAt: "",
    };
    await saveSocialPost(post);

    assert.equal(await setSocialPostTrashed(post.id, true), true);
    const [item] = await listSocialTrash();
    assert.equal(item.id, post.id);
    assert.equal((await listSocialState()).posts.some(({ id }) => id === post.id), false);
    assert.equal(await setSocialPostTrashed(post.id, true), false);
    assert.equal((await listSocialTrash())[0].expiresAt, item.expiresAt);
    await assert.rejects(() => saveSocialPost({ ...post, caption: "Autosave atrasado" }), /está na lixeira/);
    assert.equal(await setSocialPostTrashed(post.id, false), true);
    assert.equal((await listSocialState()).posts.find(({ id }) => id === post.id)?.caption, post.caption);

    await setSocialPostTrashed(post.id, true);
    const file = path.join(directory, ".social-studio", "posts.json");
    const stored = JSON.parse(await readFile(file, "utf8")) as Array<SocialPost & { deletedAt?: string }>;
    const expired = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000 - 1000).toISOString();
    for (const row of stored) row.deletedAt = expired;
    await writeFile(file, JSON.stringify(stored));

    assert.equal(await setSocialPostTrashed(post.id, false), false);
    assert.deepEqual(await listSocialTrash(), []);
    assert.deepEqual((await listSocialState()).posts, []);
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), []);
    await assert.rejects(() => saveSocialPost(post, true), /não está disponível/);
  } finally {
    process.chdir(cwd);
    overrides.forEach((key, i) => {
      if (previous[i] === undefined) delete process.env[key];
      else process.env[key] = previous[i];
    });
    await rm(directory, { recursive: true, force: true });
  }
});
