import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDocument, formatPhone, isValidCnpj, isValidCpf, parseSpaceRequest, slugProblem, toSlug } from "./spaceRequest";

test("toSlug turns a brand name into an address", () => {
  assert.equal(toSlug("Cozinha da Marina"), "cozinha-da-marina");
  assert.equal(toSlug("  Ação & Cia!! "), "acao-cia-");
  assert.equal(toSlug("--abc"), "abc");
});

test("slugProblem refuses reserved and malformed addresses", () => {
  assert.equal(slugProblem("marina"), null);
  assert.match(slugProblem("admin")!, /reservado/);
  assert.match(slugProblem("termos")!, /reservado/);
  assert.match(slugProblem("a")!, /2 letras/);
  assert.match(slugProblem("marina-")!, /hífen/);
});

test("CPF and CNPJ check digits", () => {
  assert.equal(isValidCpf("529.982.247-25"), true);
  assert.equal(isValidCpf("529.982.247-24"), false);
  assert.equal(isValidCpf("111.111.111-11"), false);
  assert.equal(isValidCnpj("50.455.636/0001-04"), true);
  assert.equal(isValidCnpj("50.455.636/0001-05"), false);
});

test("masks", () => {
  assert.equal(formatDocument("52998224725"), "529.982.247-25");
  assert.equal(formatDocument("50455636000104"), "50.455.636/0001-04");
  assert.equal(formatPhone("11912345678"), "(11) 91234-5678");
  assert.equal(formatPhone("1132345678"), "(11) 3234-5678");
});

test("parseSpaceRequest validates every field and keeps address optional", () => {
  const ok = parseSpaceRequest({
    slug: "Cozinha da Marina",
    name: " Marina  Lopes ",
    email: "Marina@Example.com",
    phone: "(11) 91234-5678",
    document: "529.982.247-25",
    instagram: "@marina.cozinha",
  });
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.data.slug, "cozinha-da-marina");
  assert.equal(ok.data.name, "Marina Lopes");
  assert.equal(ok.data.email, "marina@example.com");
  assert.equal(ok.data.instagram, "marina.cozinha");
  assert.equal(ok.data.address, "");

  const bad = parseSpaceRequest({ slug: "api", name: "", email: "x", phone: "123", document: "123", instagram: "a b" });
  assert.deepEqual(Object.keys(bad.errors).sort(), ["document", "email", "instagram", "name", "phone", "slug"]);
});
