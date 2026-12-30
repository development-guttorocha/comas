import assert from "node:assert/strict";
import test from "node:test";
import { isSpaceApprover } from "./approver";
import { approveRequest, nameFromSlug, parsePanelRequest, rejectRequest, RequestStorageMissingError, saveWorkspaceRequest } from "./requests";
import { addAccessEmail } from "@/lib/admin/apiKeys";
import { changeWorkspaceOwner, clearMembershipCache, createWorkspace, listMembershipsFor, listWorkspaceDetails, listWorkspaceMembers, planForNewWorkspace, removeWorkspaceMember } from "./workspaces";

type Row = Record<string, unknown>;
type Tables = { comas_workspaces: Row[]; comas_workspace_members: Row[]; comas_workspace_requests: Row[]; social_settings: Row[] };
const ID = "11111111-1111-4111-8111-111111111111";
const APPROVER = "aprova@example.com";

const request = (over: Row = {}): Row => ({
  id: ID, slug: "loja-da-ana", space_name: "Loja da Ana", email: "ana@example.com", person_name: null, contact: {},
  origin: "panel", status: "pending", reason: null, created_at: "2026-12-28T10:00:00Z", ...over,
});

/** Runs `fn` against an in-memory PostgREST with eq filters, inserts, patches and deletes. */
async function withDb(tables: Tables, fn: () => Promise<void>, opts: { legacy?: boolean; failMembers?: boolean; failLeave?: { on: boolean } } = {}) {
  const env = process.env as Record<string, string | undefined>;
  const set = { SUPABASE_URL: "https://db.example", SUPABASE_SERVICE_ROLE_KEY: "sb_secret_t", SPACE_APPROVER_EMAIL: APPROVER, ALLOWED_ADMIN_EMAILS: "socio@example.com" };
  const prevEnv = Object.fromEntries(Object.keys(set).map(k => [k, env[k]]));
  const prevFetch = globalThis.fetch;
  Object.assign(env, set);
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const name = url.pathname.split("/").pop() as keyof Tables;
    const method = init?.method ?? "GET";
    const body = init?.body ? (JSON.parse(String(init.body)) as Row) : {};
    const newColumns = url.search.includes("owner_email") || url.search.includes("plan") || "owner_email" in body;
    if (opts.legacy && name === "comas_workspace_requests") return Response.json({ code: "PGRST205" }, { status: 404 });
    if (opts.legacy && name === "comas_workspaces" && newColumns) return Response.json({ code: method === "POST" ? "PGRST204" : "42703" }, { status: 400 });
    if (opts.failMembers && name === "comas_workspace_members" && method === "POST") return new Response("down", { status: 500 });
    if (opts.failLeave?.on && name === "comas_workspace_members" && method === "DELETE") return new Response("down", { status: 500 });
    const filters = [...url.searchParams].filter(([, v]) => v.startsWith("eq."));
    const hits = tables[name].filter(row => filters.every(([k, v]) => String(row[k]) === v.slice(3)));
    if (method === "POST") {
      if (name === "comas_workspaces" && tables[name].some(r => r.id === body.id)) return Response.json({ code: "23505" }, { status: 409 });
      if (name === "social_settings") tables[name] = tables[name].filter(r => r.id !== body.id); // saved with an upsert
      tables[name].push({ ...body });
      return new Response(null, { status: 201 });
    }
    if (method === "PATCH") hits.forEach(row => Object.assign(row, body));
    if (method === "DELETE") tables[name] = tables[name].filter(row => !hits.includes(row));
    if (url.searchParams.get("select")?.includes("comas_workspaces(")) {
      return Response.json(hits.map(row => ({ ...row, workspace: tables.comas_workspaces.find(w => w.id === row.workspace_id) ?? null })));
    }
    return Response.json(hits);
  }) as typeof fetch;
  try {
    await fn();
  } finally {
    globalThis.fetch = prevFetch;
    for (const [k, v] of Object.entries(prevEnv)) if (v === undefined) delete env[k]; else env[k] = v;
  }
}

const empty = (over: Partial<Tables> = {}): Tables => ({ comas_workspaces: [], comas_workspace_members: [], comas_workspace_requests: [], social_settings: [], ...over });

test("the first space is free, the second is paid", async () => {
  const db = empty({ comas_workspace_requests: [request(), request({ id: ID.replace("1", "2"), slug: "outra", space_name: "Outra" })] });
  await withDb(db, async () => {
    assert.equal(await planForNewWorkspace("Ana@example.com"), "free");
    await approveRequest({ id: ID, by: APPROVER });
    assert.equal(await planForNewWorkspace("ana@example.com"), "paid");
    await approveRequest({ id: ID.replace("1", "2"), by: APPROVER });
    assert.deepEqual(db.comas_workspaces.map(w => [w.id, w.plan, w.owner_email]), [
      ["loja-da-ana", "free", "ana@example.com"],
      ["outra", "paid", "ana@example.com"],
    ]);
    assert.equal(db.comas_workspace_members.length, 2);
  });
});

test("being invited to someone else's space does not use up the free one", async () => {
  await withDb(empty({ comas_workspace_members: [{ workspace_id: "x", email: "bia@example.com", role: "owner" }] }), async () => {
    assert.equal(await planForNewWorkspace("bia@example.com"), "free");
  });
});

test("only the approver decides or creates, not even another platform administrator", async () => {
  const db = empty({ comas_workspace_requests: [request()] });
  await withDb(db, async () => {
    assert.equal(isSpaceApprover(" Aprova@Example.com "), true);
    for (const by of ["socio@example.com", "ana@example.com"]) {
      await assert.rejects(approveRequest({ id: ID, by }), { status: 403 });
      await assert.rejects(rejectRequest({ id: ID, by }), { status: 403 });
      await assert.rejects(createWorkspace({ name: "X1", ownerEmail: by, createdBy: by }), { status: 403 });
    }
    assert.equal(db.comas_workspace_requests[0]!.status, "pending");
    assert.equal(db.comas_workspaces.length, 0);
  });
});

test("a request is decided once, and goes back to the queue when the space cannot be created", async () => {
  const db = empty({ comas_workspaces: [{ id: "loja-da-ana", name: "Outra loja" }], comas_workspace_requests: [request()] });
  await withDb(db, async () => {
    await assert.rejects(approveRequest({ id: ID, by: APPROVER }), /já está em uso/);
    assert.equal(db.comas_workspace_requests[0]!.status, "pending");
    await approveRequest({ id: ID, by: APPROVER, slug: "loja-ana" });
    assert.equal(db.comas_workspace_requests[0]!.workspace_id, "loja-ana");
    await assert.rejects(approveRequest({ id: ID, by: APPROVER }), /já foi respondido/);
    await assert.rejects(rejectRequest({ id: ID, by: APPROVER }), /já foi respondido/);
  });
});

test("a space whose owner could not be saved is not left behind", async () => {
  const db = empty({ comas_workspace_requests: [request()] });
  await withDb(db, async () => {
    await assert.rejects(approveRequest({ id: ID, by: APPROVER }));
    assert.equal(db.comas_workspaces.length, 0);
    assert.equal(db.comas_workspace_requests[0]!.status, "pending");
  }, { failMembers: true });
});

test("before comas_workspace_requests.sql spaces still work and the queue says what is missing", async () => {
  const db = empty({ comas_workspaces: [{ id: "antigo", name: "Antigo" }] });
  await withDb(db, async () => {
    assert.equal((await listWorkspaceDetails())[0]!.plan, "free");
    await createWorkspace({ name: "Novo", ownerEmail: "ana@example.com", createdBy: APPROVER });
    assert.equal(db.comas_workspaces.length, 2);
    assert.equal(await planForNewWorkspace("ana@example.com"), "paid");
    await assert.rejects(saveWorkspaceRequest({ slug: "a1", spaceName: "A", email: "a@b.co", origin: "site" }), RequestStorageMissingError);
  }, { legacy: true });
});

test("a panel request needs a name and a free, usable address", async () => {
  await withDb(empty({ comas_workspaces: [{ id: "em-uso", name: "Em uso" }] }), async () => {
    assert.deepEqual(await parsePanelRequest({ name: " Estúdio da Ana ", slug: "" }), { name: "Estúdio da Ana", slug: "estudio-da-ana" });
    await assert.rejects(parsePanelRequest({ name: "", slug: "x1" }), /nome/);
    await assert.rejects(parsePanelRequest({ name: "Adm", slug: "admin" }), /reservado/);
    await assert.rejects(parsePanelRequest({ name: "Outro", slug: "em-uso" }), { status: 409 });
  });
  assert.equal(nameFromSlug("estudio-da-ana"), "Estudio da ana");
});

test("the approver moves a space created for the wrong e-mail to the one the person signs in with", async () => {
  const wrong = "ana@hotmail.example.com";
  const right = "ana@gmail.example.com";
  const db = empty();
  await withDb(db, async () => {
    clearMembershipCache();
    const { id } = await createWorkspace({ name: "Loja da Ana", ownerEmail: wrong, createdBy: APPROVER });
    for (const by of ["socio@example.com", wrong]) {
      await assert.rejects(changeWorkspaceOwner({ workspaceId: id, email: by, by }), { status: 403 });
    }
    await assert.rejects(changeWorkspaceOwner({ workspaceId: "nao-existe", email: right, by: APPROVER }), { status: 404 });
    await assert.rejects(changeWorkspaceOwner({ workspaceId: id, email: wrong, by: APPROVER }), { status: 409 });

    await changeWorkspaceOwner({ workspaceId: id, email: ` ${right.toUpperCase()} `, by: APPROVER });
    assert.deepEqual(db.comas_workspace_members.map(m => [m.workspace_id, m.email, m.role]), [[id, right, "owner"]]);
    assert.equal(db.comas_workspaces[0]!.owner_email, right);
    assert.equal(db.comas_workspaces[0]!.plan, "free");
    assert.deepEqual((await listMembershipsFor(right)).map(m => m.workspace.id), [id]);
    assert.deepEqual(await listMembershipsFor(wrong), []);
  });
});

test("the administrator leaves the default space once it has its own owner and they have another space", async () => {
  const admin = "socio@example.com";
  const ids = async () => (await listMembershipsFor(admin, { fresh: true })).map(m => m.workspace.id);
  const db = empty({ comas_workspaces: [{ id: "default", name: "Texto em Ciclo", plan: "free", owner_email: null }] });
  await withDb(db, async () => {
    clearMembershipCache();
    // An owner of its own is not enough: without another space the administrator would be locked out.
    await changeWorkspaceOwner({ workspaceId: "default", email: "rita@example.com", by: APPROVER });
    assert.equal(db.comas_workspaces[0]!.plan, "free");
    assert.deepEqual(await ids(), ["default"]);

    await createWorkspace({ name: "Testes", ownerEmail: admin, createdBy: APPROVER });
    assert.deepEqual(await ids(), ["testes"]);
    assert.deepEqual((await listWorkspaceMembers("default")).map(m => [m.email, m.role]), [["rita@example.com", "owner"]]);
    // The last owner cannot leave the space without anyone.
    await assert.rejects(removeWorkspaceMember("default", "rita@example.com"), { status: 409 });
  });
});

test("a change of owner that fails halfway can be tried again and still removes the previous person", async () => {
  const db = empty();
  const failLeave = { on: true };
  await withDb(db, async () => {
    const { id } = await createWorkspace({ name: "Loja", ownerEmail: "ana@example.com", createdBy: APPROVER });
    const change = () => changeWorkspaceOwner({ workspaceId: id, email: "bia@example.com", by: APPROVER });
    await assert.rejects(change());
    assert.equal(db.comas_workspaces[0]!.owner_email, "ana@example.com");
    failLeave.on = false;
    db.comas_workspace_members = db.comas_workspace_members.filter(m => m.email !== "bia@example.com"); // the fake has no upsert
    await change();
    assert.deepEqual(db.comas_workspace_members.map(m => m.email), ["bia@example.com"]);
    assert.equal(db.comas_workspaces[0]!.owner_email, "bia@example.com");
  }, { failLeave });
});

test("replacing the owner of the default space also takes back an invitation from Conexões", async () => {
  const env = process.env as Record<string, string | undefined>;
  const prev = { EXTRA_ADMIN_EMAILS: env.EXTRA_ADMIN_EMAILS, AUTH_SECRET: env.AUTH_SECRET, VERCEL: env.VERCEL };
  Object.assign(env, { EXTRA_ADMIN_EMAILS: "", AUTH_SECRET: "requests-test", VERCEL: "1" }); // VERCEL: no local files
  const db = empty({ comas_workspaces: [{ id: "default", name: "Texto em Ciclo", owner_email: null }] });
  try {
    await withDb(db, async () => {
      clearMembershipCache();
      await addAccessEmail("ana@example.com");
      await changeWorkspaceOwner({ workspaceId: "default", email: "ana@example.com", by: APPROVER });
      await changeWorkspaceOwner({ workspaceId: "default", email: "bia@example.com", by: APPROVER });
      assert.deepEqual(await listMembershipsFor("ana@example.com", { fresh: true }), []);
      assert.deepEqual((await listMembershipsFor("bia@example.com")).map(m => m.role), ["owner"]);
    });
  } finally {
    for (const [k, v] of Object.entries(prev)) if (v === undefined) delete env[k]; else env[k] = v;
  }
});
