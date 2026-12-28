import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { completeLogin, makeSessionToken, resolveWorkspaceSession, sendLoginCode, SOCIAL_COOKIE_NAME } from "@/lib/social/auth";
import { proxy } from "@/proxy";
import {
  clearMembershipCache,
  DEFAULT_WORKSPACE,
  envMemberships,
  listMembershipsFor,
  mergeMemberships,
  pickActiveMembership,
  removeWorkspaceMember,
  slugifyWorkspaceId,
  type Membership,
} from "./workspaces";

async function withEnv<T>(overrides: Record<string, string | undefined>, fn: () => Promise<T> | T): Promise<T> {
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

const BASE_ENV = {
  AUTH_SECRET: "workspace-test-secret",
  RESEND_API_KEY: "re_workspace_test",
  ALLOWED_ADMIN_EMAILS: "dono@comas.dev",
  EXTRA_ADMIN_EMAILS: "editora@comas.dev",
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_workspace_test",
};

type Row = { workspace_id: string; email: string; role: "owner" | "editor" };

/** A tiny PostgREST stand-in for the two workspace tables. */
function fakeSupabase(members: Row[], workspaces: Array<{ id: string; name: string }>, opts?: { missing?: boolean; noForeignKey?: boolean }) {
  const prev = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push(`${init?.method ?? "GET"} ${url.pathname}${url.search}`);
    if (opts?.missing) return new Response(JSON.stringify({ code: "PGRST205" }), { status: 404 });
    if (url.pathname.endsWith("/comas_workspace_members")) {
      const email = url.searchParams.get("email")?.replace(/^eq\./, "");
      const ws = url.searchParams.get("workspace_id")?.replace(/^eq\./, "");
      if ((init?.method ?? "GET") === "DELETE") {
        const i = members.findIndex(m => m.email === email && m.workspace_id === ws);
        if (i >= 0) members.splice(i, 1);
        return new Response(null, { status: 204 });
      }
      const rows = members.filter(m => (!email || m.email === email) && (!ws || m.workspace_id === ws));
      if (!url.searchParams.get("select")?.includes("comas_workspaces(")) return Response.json(rows);
      if (opts?.noForeignKey) return Response.json({ code: "PGRST200" }, { status: 400 });
      return Response.json(rows.map(m => ({ ...m, workspace: workspaces.find(w => w.id === m.workspace_id) ?? null })));
    }
    if (url.pathname.endsWith("/comas_workspaces")) {
      const ids = (url.searchParams.get("id") ?? "").replace(/^in\.\(|\)$/g, "").split(",");
      return Response.json(workspaces.filter(w => ids.includes(w.id)));
    }
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = prev; } };
}

test("env allowlist maps to the default workspace: owners and invited editors", async () => {
  await withEnv(BASE_ENV, () => {
    assert.deepEqual(envMemberships("Dono@Comas.dev"), [{ workspace: DEFAULT_WORKSPACE, role: "owner", source: "env" }]);
    assert.deepEqual(envMemberships("editora@comas.dev"), [{ workspace: DEFAULT_WORKSPACE, role: "editor", source: "env" }]);
    assert.deepEqual(envMemberships("estranho@comas.dev"), []);
  });
});

test("merging keeps one entry per workspace with the higher role, default first", () => {
  const db: Membership[] = [
    { workspace: { id: "default", name: "Texto em Ciclo (renomeado)" }, role: "editor", source: "database" },
    { workspace: { id: "cliente-b", name: "Cliente B" }, role: "editor", source: "database" },
    { workspace: { id: "cliente-a", name: "Cliente A" }, role: "owner", source: "database" },
  ];
  const env: Membership[] = [{ workspace: DEFAULT_WORKSPACE, role: "owner", source: "env" }];
  const merged = mergeMemberships(env, db);
  assert.deepEqual(merged.map(m => [m.workspace.id, m.role]), [["default", "owner"], ["cliente-a", "owner"], ["cliente-b", "editor"]]);
  assert.equal(merged[0]!.workspace.name, "Texto em Ciclo (renomeado)");
  assert.equal(pickActiveMembership(merged, "cliente-b")!.workspace.id, "cliente-b");
  assert.equal(pickActiveMembership(merged, "outro")!.workspace.id, "default");
  assert.equal(pickActiveMembership([], "default"), null);
});

test("database members get their workspaces; missing tables fall back to the env setup", async () => {
  await withEnv(BASE_ENV, async () => {
    clearMembershipCache();
    const db = fakeSupabase(
      [{ workspace_id: "cliente-a", email: "ana@cliente.com", role: "owner" }],
      [{ id: "cliente-a", name: "Cliente A" }],
    );
    try {
      const ana = await listMembershipsFor("ana@cliente.com");
      assert.deepEqual(ana.map(m => [m.workspace.id, m.role, m.source]), [["cliente-a", "owner", "database"]]);
    } finally {
      db.restore();
    }

    clearMembershipCache();
    const missing = fakeSupabase([], [], { missing: true });
    try {
      assert.deepEqual(await listMembershipsFor("ana@cliente.com"), []);
      assert.equal((await listMembershipsFor("dono@comas.dev"))[0]!.workspace.id, "default");
    } finally {
      missing.restore();
    }
  });
});

test("a session belongs to one workspace; members of another workspace never see it", async () => {
  await withEnv(BASE_ENV, async () => {
    clearMembershipCache();
    const members: Row[] = [
      { workspace_id: "cliente-a", email: "ana@cliente.com", role: "owner" },
      { workspace_id: "cliente-b", email: "bia@outra.com", role: "editor" },
    ];
    const db = fakeSupabase(members, [{ id: "cliente-a", name: "Cliente A" }, { id: "cliente-b", name: "Cliente B" }]);
    try {
      // A database-only member cannot get a token without the membership being checked first.
      assert.throws(() => makeSessionToken("ana@cliente.com"), /não autorizado/);
      const ana = makeSessionToken("ana@cliente.com", { workspaceId: "cliente-a", member: true });
      const session = await resolveWorkspaceSession(ana);
      assert.equal(session.authenticated, true);
      assert.equal(session.workspace?.id, "cliente-a");
      assert.equal(session.role, "owner");
      assert.equal(session.platformAdmin, false);

      // A cookie that claims another workspace falls back to one the person really belongs to.
      const forged = makeSessionToken("bia@outra.com", { workspaceId: "cliente-a", member: true });
      const bia = await resolveWorkspaceSession(forged);
      assert.equal(bia.workspace?.id, "cliente-b");

      // The proxy only checks the signature, so the page shell loads; data stays behind getSocialSession.
      const req = new NextRequest("https://comas.example/admin/estudio", { headers: { cookie: `${SOCIAL_COOKIE_NAME}=${ana}` } });
      assert.equal(proxy(req).headers.get("x-middleware-next"), "1");

      // Removing the member ends the session on the next check.
      await assert.rejects(removeWorkspaceMember("cliente-a", "ana@cliente.com"), /pelo menos um dono/);
      members.push({ workspace_id: "cliente-a", email: "caio@cliente.com", role: "owner" });
      await removeWorkspaceMember("cliente-a", "ana@cliente.com");
      const after = await resolveWorkspaceSession(ana);
      assert.equal(after.authenticated, false);
      assert.equal(after.email, undefined);
    } finally {
      db.restore();
    }
  });
});

test("platform owners keep access to the default workspace when the database is down", async () => {
  await withEnv(BASE_ENV, async () => {
    clearMembershipCache();
    const prev = globalThis.fetch;
    globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
    try {
      const owner = await resolveWorkspaceSession(makeSessionToken("dono@comas.dev"));
      assert.equal(owner.authenticated, true);
      assert.equal(owner.workspace?.id, "default");
      assert.equal(owner.platformAdmin, true);
      const outsider = await resolveWorkspaceSession(makeSessionToken("x@y.com", { member: true }));
      assert.equal(outsider.authenticated, false);
    } finally {
      globalThis.fetch = prev;
    }
  });
});

test("a database-only member can log in with the e-mail code and lands in their workspace", async () => {
  await withEnv(BASE_ENV, async () => {
    clearMembershipCache();
    const db = fakeSupabase(
      [{ workspace_id: "cliente-a", email: "ana@cliente.com", role: "editor" }],
      [{ id: "cliente-a", name: "Cliente A" }],
    );
    const supabaseFetch = globalThis.fetch;
    let subject = "";
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input).startsWith("https://api.resend.com")) {
        subject = JSON.parse(String(init?.body)).subject;
        return Response.json({ id: "email_1" });
      }
      return supabaseFetch(input, init);
    }) as typeof fetch;
    try {
      await assert.rejects(sendLoginCode("ninguem@cliente.com"), /não autorizado/);
      const { challengeToken } = await sendLoginCode("ana@cliente.com");
      const code = subject.match(/(\d{6})/)![1]!;
      assert.deepEqual(await completeLogin(challengeToken, code), { email: "ana@cliente.com", workspaceId: "cliente-a" });
    } finally {
      db.restore();
    }
  });
});

test("memberships take one trip to the database, with a fallback when it cannot join the tables", async () => {
  await withEnv(BASE_ENV, async () => {
    for (const [noForeignKey, trips] of [[false, 1], [true, 3]] as const) {
      clearMembershipCache();
      const db = fakeSupabase(
        [{ workspace_id: "cliente-a", email: "ana@cliente.com", role: "editor" }],
        [{ id: "cliente-a", name: "Cliente A" }],
        { noForeignKey },
      );
      try {
        assert.deepEqual(await listMembershipsFor("ana@cliente.com"), [
          { workspace: { id: "cliente-a", name: "Cliente A" }, role: "editor", source: "database" },
        ]);
        assert.equal(db.calls.length, trips);
      } finally {
        db.restore();
      }
    }
  });
});

test("workspace ids come from the name", () => {
  assert.equal(slugifyWorkspaceId("Clínica São João"), "clinica-sao-joao");
  assert.match(slugifyWorkspaceId("!"), /^espaco-/);
});
