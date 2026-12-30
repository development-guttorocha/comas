import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { listDocuments, writeDocument } from "@/lib/documents/store";
import { isWorkspaceMediaUrl, mediaBlobPath } from "@/lib/social/media";
import { listSocialState, saveSocialPost, saveSocialTheme } from "@/lib/social/store";
import { createSitePageRecord, listSitePages, saveSitePage } from "@/lib/site/store";
import type { SocialPost } from "@/lib/social/types";
import { assertWorkspaceId, localStudioFile, settingsRowId } from "./scope";

async function withEnv<T>(overrides: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const env = process.env as Record<string, string | undefined>;
  const previous = Object.fromEntries(Object.keys(overrides).map(k => [k, env[k]]));
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) delete env[k];
    else env[k] = v;
  }
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(previous)) {
      if (v === undefined) delete env[k];
      else env[k] = v;
    }
  }
}

const post = (id: string, title: string): SocialPost => ({
  id, title, format: "carousel", status: "in_review", slides: [], caption: "", createdAt: "", updatedAt: "",
});

test("workspace ids are validated before they reach a query or a path", () => {
  assert.equal(settingsRowId("default", "site_pages"), "site_pages");
  assert.equal(settingsRowId("cliente-a", "site_pages"), "cliente-a:site_pages");
  assert.match(localStudioFile("cliente-a", "posts.json"), /\.social-studio\/ws\/cliente-a\/posts\.json$/);
  for (const bad of ["", "Default", "a", "default&id=eq.x", "../etc", "cliente a"]) {
    assert.throws(() => assertWorkspaceId(bad), /Espaço inválido/);
  }
});

test("Supabase queries for posts, theme and documents carry the workspace", async () => {
  const calls: Array<{ url: URL; method: string; body: Record<string, unknown> | null }> = [];
  const prevFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: new URL(String(input)), method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : null });
    return Response.json([]);
  }) as typeof fetch;
  try {
    await withEnv({ SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "sb_secret_scope" }, async () => {
      await listSocialState("cliente-a");
      await saveSocialPost("cliente-a", post("post_1", "Do cliente A"));
      // An update that matches no row of this workspace (e.g. a post id of another workspace) is refused.
      await assert.rejects(saveSocialPost("cliente-a", post("post_1", "Do cliente A"), true), /não está disponível/);
      await saveSocialTheme("cliente-a", {} as never);
      await listDocuments("cliente-a", 1);
      await writeDocument("cliente-a", "11111111-1111-4111-8111-111111111111", {
        baseRevision: null, revision: "22222222-2222-4222-8222-222222222222", title: "Doc", blocks: [],
      } as never);
    });
  } finally {
    globalThis.fetch = prevFetch;
  }
  const [postsList, themeRead, insert, update, themeSave, docsList, docInsert, docCheck] = calls;
  assert.equal(postsList!.url.searchParams.get("workspace_id"), "eq.cliente-a");
  assert.equal(themeRead!.url.searchParams.get("id"), "eq.cliente-a:default");
  assert.equal(insert!.body!.workspace_id, "cliente-a");
  assert.equal(update!.method, "PATCH");
  assert.equal(update!.url.searchParams.get("workspace_id"), "eq.cliente-a");
  assert.equal(themeSave!.body!.id, "cliente-a:default");
  assert.equal(docsList!.url.searchParams.get("workspace_id"), "eq.cliente-a");
  assert.equal(docInsert!.method, "POST");
  assert.equal(docInsert!.body!.workspace_id, "cliente-a");
  // The conflict check after an ignored insert only looks inside the same workspace.
  assert.equal(docCheck!.url.searchParams.get("workspace_id"), "eq.cliente-a");
});

test("without Supabase each workspace has its own local files", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "comas-ws-"));
  const cwd = process.cwd();
  process.chdir(dir);
  try {
    await withEnv({ SUPABASE_URL: undefined, NEXT_PUBLIC_SUPABASE_URL: undefined, SUPABASE_SERVICE_ROLE_KEY: undefined, SUPABASE_SECRET_KEY: undefined }, async () => {
      await saveSocialPost("cliente-a", post("post_a", "Só do A"));
      const a = await listSocialState("cliente-a");
      const b = await listSocialState("cliente-b");
      assert.deepEqual(a.posts.map(p => p.id), ["post_a"]);
      assert.deepEqual(b.posts, []);
      assert.equal((await listSocialState("default")).posts.some(p => p.id === "post_a"), false);

      // IZI-18: espaços novos começam vazios — sem seed automático.
      assert.deepEqual(await listSitePages("cliente-a"), []);
      assert.deepEqual(await listSitePages("cliente-b"), []);
      await createSitePageRecord("cliente-a", { name: "Home do A", slug: "home", template: "landing" });
      const pagesA = await listSitePages("cliente-a");
      await saveSitePage("cliente-a", { ...pagesA[0]!, name: "Home do A" });
      assert.equal((await listSitePages("cliente-a"))[0]!.name, "Home do A");
      assert.deepEqual(await listSitePages("cliente-b"), []);
    });
  } finally {
    process.chdir(cwd);
    await rm(dir, { recursive: true, force: true });
  }
});

test("media paths and deletions stay inside the workspace", () => {
  assert.equal(mediaBlobPath("default", "social-media/x.webp"), "social-media/x.webp");
  assert.equal(mediaBlobPath("cliente-a", "social-media/x.webp"), "w/cliente-a/social-media/x.webp");
  const blob = (p: string) => `https://abc.public.blob.vercel-storage.com/${p}`;
  assert.equal(isWorkspaceMediaUrl("default", blob("social-media/estudio/x.webp")), true);
  assert.equal(isWorkspaceMediaUrl("default", blob("w/cliente-a/social-media/x.webp")), false);
  assert.equal(isWorkspaceMediaUrl("default", blob("comas-admin/api-keys.enc.json")), false);
  assert.equal(isWorkspaceMediaUrl("cliente-a", blob("w/cliente-a/muapi/1.png")), true);
  assert.equal(isWorkspaceMediaUrl("cliente-a", blob("social-media/estudio/x.webp")), false);
  assert.equal(isWorkspaceMediaUrl("default", "/social-media/foto.webp"), true);
  assert.equal(isWorkspaceMediaUrl("default", "/social-media/ws/cliente-a/foto.webp"), false);
  assert.equal(isWorkspaceMediaUrl("cliente-a", "/social-media/ws/cliente-a/foto.webp"), true);
  assert.equal(isWorkspaceMediaUrl("cliente-a", "/social-media/ws/cliente-a/../foto.webp"), false);
});
