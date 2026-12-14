import assert from "node:assert/strict";
import test from "node:test";
import { isPlatformPath, publicSiteUrl, shortSiteHost } from "./sitePath";

test("short site host is read from the env and cleaned", () => {
  assert.equal(shortSiteHost({ NEXT_PUBLIC_SHORT_SITE_HOST: " https://IZB.me/ " }), "izb.me");
  assert.equal(shortSiteHost({}), "");
  assert.equal(shortSiteHost({ NEXT_PUBLIC_SHORT_SITE_HOST: "nao é host" }), "");
});

test("site paths go on the short domain; platform paths stay put", () => {
  assert.equal(publicSiteUrl("/teste-gutto", "https://izibizi.app", "izb.me"), "https://izb.me/teste-gutto");
  assert.equal(publicSiteUrl("/texto-em-ciclo/links", "", "izb.me"), "https://izb.me/texto-em-ciclo/links");
  assert.equal(publicSiteUrl("/p/links", "https://izibizi.app", "izb.me"), "https://izibizi.app/p/links");
  assert.equal(publicSiteUrl("/teste-gutto", "https://izibizi.app", ""), "https://izibizi.app/teste-gutto");
});

test("platform paths: root, admin, legal pages and old links", () => {
  for (const p of ["/", "/admin", "/admin/site", "/termos", "/privacidade", "/p/links", "/comas"]) assert.equal(isPlatformPath(p), true, p);
  for (const p of ["/teste-gutto", "/texto-em-ciclo", "/texto-em-ciclo/links"]) assert.equal(isPlatformPath(p), false, p);
});
