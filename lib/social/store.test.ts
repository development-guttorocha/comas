import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { SocialPost } from "./types";

test("local calendar dates survive editing and trash until the post is purged", async () => {
  const cwd = process.cwd();
  const directory = await mkdtemp(path.join(os.tmpdir(), "comas-post-trash-"));
  const overrides = ["SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
  const previous = overrides.map(key => process.env[key]);

  try {
    for (const key of overrides) delete process.env[key];
    process.chdir(directory);
    const {
      listCalendarPosts, listSocialState, listSocialTrash,
      saveSocialPost, setSocialPostPlannedDate, setSocialPostTrashed,
    } = await import("./store");
    const post: SocialPost = {
      id: "trash-test",
      title: "Post para teste",
      caption: "Legenda original",
      instagramPermalink: "https://instagram.com/p/exemplo/?igsh=abc",
      format: "studio_doc",
      status: "in_review",
      slides: [],
      createdAt: "",
      updatedAt: "",
    };
    await saveSocialPost("default", post);
    const other = { ...post, id: "other-calendar-post" };
    await saveSocialPost("default", other);
    const date = "2026-12-01";
    assert.equal((await listCalendarPosts("default")).find(({ id }) => id === post.id)?.plannedDate, null);
    await setSocialPostPlannedDate("default", post.id, date);
    await saveSocialPost("default", { ...post, title: "Editado depois de agendar" }, true);
    await setSocialPostPlannedDate("default", other.id, date);
    assert.equal((await listCalendarPosts("default")).filter(item => item.plannedDate === date).length, 2);
    assert.equal((await listCalendarPosts("default")).find(({ id }) => id === post.id)?.title, "Editado depois de agendar");
    await setSocialPostPlannedDate("default", other.id, "2026-12-08");
    assert.equal((await listCalendarPosts("default")).find(({ id }) => id === other.id)?.plannedDate, "2026-12-08");
    await setSocialPostPlannedDate("default", other.id, null);
    assert.equal((await listCalendarPosts("default")).find(({ id }) => id === other.id)?.plannedDate, null);

    assert.equal(await setSocialPostTrashed("default", post.id, true), true);
    const [item] = await listSocialTrash("default");
    assert.equal(item.id, post.id);
    assert.equal((await listSocialState("default")).posts.some(({ id }) => id === post.id), false);
    assert.equal((await listCalendarPosts("default")).some(({ id }) => id === post.id), false);
    assert.equal(await setSocialPostPlannedDate("default", post.id, null), null);
    assert.equal(await setSocialPostTrashed("default", post.id, true), false);
    assert.equal((await listSocialTrash("default"))[0].expiresAt, item.expiresAt);
    await assert.rejects(() => saveSocialPost("default", { ...post, caption: "Autosave atrasado" }), /está na lixeira/);
    assert.equal(await setSocialPostTrashed("default", post.id, false), true);
    const restored = (await listSocialState("default")).posts.find(({ id }) => id === post.id);
    assert.equal(restored?.caption, post.caption);
    assert.equal(restored?.instagramPermalink, "https://www.instagram.com/p/exemplo/");
    assert.equal((await listCalendarPosts("default")).find(({ id }) => id === post.id)?.plannedDate, date);

    await setSocialPostTrashed("default", post.id, true);
    await setSocialPostTrashed("default", other.id, true);
    const file = path.join(directory, ".social-studio", "posts.json");
    const stored = JSON.parse(await readFile(file, "utf8")) as Array<SocialPost & { deletedAt?: string }>;
    const expired = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000 - 1000).toISOString();
    for (const row of stored) row.deletedAt = expired;
    await writeFile(file, JSON.stringify(stored));

    assert.equal(await setSocialPostTrashed("default", post.id, false), false);
    assert.deepEqual(await listSocialTrash("default"), []);
    assert.deepEqual((await listSocialState("default")).posts, []);
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), []);
    await assert.rejects(() => saveSocialPost("default", post, true), /não está disponível/);
  } finally {
    process.chdir(cwd);
    overrides.forEach((key, i) => {
      if (previous[i] === undefined) delete process.env[key];
      else process.env[key] = previous[i];
    });
    await rm(directory, { recursive: true, force: true });
  }
});
