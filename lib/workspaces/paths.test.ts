import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { publicPathForPage } from "@/lib/site/model";
import { isReservedWorkspaceId, workspaceForPath, workspaceSiteBase } from "./paths";

const known = new Set(["teste-gutto"]);
const exists = async (id: string) => known.has(id);

describe("workspace sites under the platform domain", () => {
  it("maps /texto-em-ciclo to the default workspace and /<id> to the others", async () => {
    assert.equal(await workspaceForPath("texto-em-ciclo", exists), "default");
    assert.equal(await workspaceForPath("teste-gutto", exists), "teste-gutto");
    assert.equal(await workspaceForPath("Teste-Gutto", exists), "teste-gutto");
    assert.equal(await workspaceForPath("nao-existe", exists), null);
  });

  it("never treats app routes or the raw default id as a workspace", async () => {
    for (const seg of ["admin", "api", "p", "default", "sitemap", "x"]) {
      assert.equal(await workspaceForPath(seg, async () => true), null, seg);
    }
    assert.equal(isReservedWorkspaceId("admin"), true);
    assert.equal(isReservedWorkspaceId("texto-em-ciclo"), true);
    assert.equal(isReservedWorkspaceId("teste-gutto"), false);
  });

  it("builds page addresses under the workspace base", () => {
    assert.equal(workspaceSiteBase("default"), "/texto-em-ciclo");
    assert.equal(workspaceSiteBase("teste-gutto"), "/teste-gutto");
    assert.equal(publicPathForPage("home", "/teste-gutto"), "/teste-gutto");
    assert.equal(publicPathForPage("links", "/teste-gutto"), "/teste-gutto/links");
    assert.equal(publicPathForPage("links"), "/p/links");
    assert.equal(publicPathForPage("home"), "/");
  });
});
