import assert from "node:assert/strict";
import test from "node:test";
import { googleOwnerKey } from "@/lib/social/googleCalendar/store";
import { SupabaseScheduleStore } from "@/lib/social/zernio/store";

test("Google connections are kept per workspace without moving today's rows", () => {
  assert.equal(googleOwnerKey("default", "autora@example.com"), "autora@example.com");
  assert.equal(googleOwnerKey("cliente-a", "autora@example.com"), "cliente-a:autora@example.com");
  assert.throws(() => googleOwnerKey("../x", "autora@example.com"), /Espaço inválido/);
});

test("a workspace's Zernio profile only schedules that workspace's posts", async () => {
  const queries: URLSearchParams[] = [];
  const store = new SupabaseScheduleStore({ key: "k", url: "https://db.example" }, "a".repeat(24), async input => {
    const url = new URL(String(input));
    queries.push(url.searchParams);
    return Response.json([]);
  }, "cliente-a");
  await assert.rejects(
    store.reserve({
      id: "11111111-1111-4111-8111-111111111111", studioPostId: "post-1", accountId: "b".repeat(24),
      scheduledFor: "2027-01-01T10:00:00.000Z", caption: "", images: [],
    } as unknown as Parameters<typeof store.reserve>[0], "hash"),
    { code: "studio_post_unavailable" },
  );
  assert.equal(queries[0]!.get("workspace_id"), "eq.cliente-a");
  assert.throws(() => new SupabaseScheduleStore({ key: "k", url: "https://db.example" }, "a".repeat(24), fetch, "x;drop"));
});
