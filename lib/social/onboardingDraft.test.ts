import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildOnboardingReloginHref,
  classifyOnboardingError,
  clearOnboardingDraft,
  inferBrandNameFromUrl,
  isBrandConfigured,
  isLegacyPlaceholderBrandName,
  onboardingDraftKey,
  readOnboardingDraft,
  sanitizeOnboardingReturnTo,
  saveOnboardingDraft,
  type OnboardingDraft,
} from "./onboardingDraft";
import { NEUTRAL_SOCIAL_THEME } from "./presets";

function createMemoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    storage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, value); },
      removeItem: (key: string) => { data.delete(key); },
    },
  };
}

const baseDraft: OnboardingDraft = {
  step: "marca",
  url: "ateliesol.com.br",
  brandName: "Ateliê Sol",
  handle: "@ateliesol",
  mainColor: "#B84220",
  secondColor: "#F3E5D8",
  colors: ["#B84220", "#F3E5D8"],
  nicheId: "confeitaria",
  aiPersona: "Tom acolhedor e prático.",
  signature: "both",
  idea: "Como conservar bolos caseiros",
  updatedAt: "2026-12-30T20:00:00.000Z",
};

describe("onboardingDraft storage", () => {
  it("salva, lê e limpa rascunho no mesmo escopo de conta e espaço", () => {
    const mem = createMemoryStorage();
    const getStorage = () => mem.storage;
    assert.equal(saveOnboardingDraft("Ana@Exemplo.com", "ws-1", baseDraft, getStorage), true);
    assert.ok(mem.data.has(onboardingDraftKey("ws-1")));
    assert.deepEqual(readOnboardingDraft("ana@exemplo.com", "ws-1", getStorage), baseDraft);
    clearOnboardingDraft("ws-1", getStorage);
    assert.equal(readOnboardingDraft("ana@exemplo.com", "ws-1", getStorage), null);
  });

  it("isola e descarta rascunho quando a conta muda", () => {
    const mem = createMemoryStorage();
    const getStorage = () => mem.storage;
    saveOnboardingDraft("ana@exemplo.com", "ws-1", baseDraft, getStorage);
    assert.equal(readOnboardingDraft("bia@exemplo.com", "ws-1", getStorage), null);
    assert.equal(mem.data.has(onboardingDraftKey("ws-1")), false);
  });

  it("isola e descarta rascunho quando o espaço muda", () => {
    const mem = createMemoryStorage();
    const getStorage = () => mem.storage;
    saveOnboardingDraft("ana@exemplo.com", "ws-1", baseDraft, getStorage);
    assert.equal(readOnboardingDraft("ana@exemplo.com", "ws-2", getStorage), null);
    assert.deepEqual(readOnboardingDraft("ana@exemplo.com", "ws-1", getStorage), baseDraft);
    mem.storage.setItem(onboardingDraftKey("ws-2"), mem.storage.getItem(onboardingDraftKey("ws-1"))!);
    assert.equal(readOnboardingDraft("ana@exemplo.com", "ws-2", getStorage), null);
    assert.equal(mem.data.has(onboardingDraftKey("ws-2")), false);
  });

  it("descarta registro legado sem escopo ou JSON corrompido", () => {
    const mem = createMemoryStorage();
    const getStorage = () => mem.storage;
    mem.data.set(onboardingDraftKey("ws-1"), JSON.stringify(baseDraft));
    assert.equal(readOnboardingDraft("ana@exemplo.com", "ws-1", getStorage), null);
    assert.equal(mem.data.has(onboardingDraftKey("ws-1")), false);

    mem.data.set(onboardingDraftKey("ws-1"), "{invalido");
    assert.equal(readOnboardingDraft("ana@exemplo.com", "ws-1", getStorage), null);
    assert.equal(mem.data.has(onboardingDraftKey("ws-1")), false);
  });

  it("não salva rascunho vazio nem sem escopo e lida com exceções de storage", () => {
    const mem = createMemoryStorage();
    const getStorage = () => mem.storage;
    const emptyDraft: OnboardingDraft = {
      step: "origem",
      url: "",
      brandName: "",
      handle: "",
      mainColor: "",
      secondColor: "",
      colors: [],
      nicheId: "",
      aiPersona: "",
      idea: "",
      updatedAt: "2026-12-30T20:00:00.000Z",
    };
    assert.equal(saveOnboardingDraft("ana@exemplo.com", "ws-1", emptyDraft, getStorage), false);
    assert.equal(saveOnboardingDraft("", "ws-1", baseDraft, getStorage), false);
    assert.equal(saveOnboardingDraft("ana@exemplo.com", "", baseDraft, getStorage), false);

    const broken = () => {
      throw new Error("QuotaExceededError");
    };
    assert.equal(saveOnboardingDraft("ana@exemplo.com", "ws-1", baseDraft, broken), false);
    assert.equal(readOnboardingDraft("ana@exemplo.com", "ws-1", broken), null);
    assert.doesNotThrow(() => clearOnboardingDraft("ws-1", broken));
  });
});

describe("isBrandConfigured e placeholders legados", () => {
  it("não considera marca configurada quando está neutra ou só com welcomedAt após pular", () => {
    assert.equal(isBrandConfigured(null), false);
    assert.equal(isBrandConfigured(undefined), false);
    assert.equal(isBrandConfigured(NEUTRAL_SOCIAL_THEME), false);
    assert.equal(isBrandConfigured({ ...NEUTRAL_SOCIAL_THEME, welcomedAt: "2026-12-30T20:00:00.000Z" }), false);
    assert.equal(isBrandConfigured({ ...NEUTRAL_SOCIAL_THEME, brandName: "   " }), false);
    assert.equal(isBrandConfigured({ ...NEUTRAL_SOCIAL_THEME, brandName: "Ateliê Sol" }), true);
  });

  it("reconhece marcas legadas/placeholder", () => {
    assert.equal(isLegacyPlaceholderBrandName("Maré Alta Studio"), true);
    assert.equal(isLegacyPlaceholderBrandName("Texto em Ciclo"), true);
    assert.equal(isLegacyPlaceholderBrandName("Ateliê Farol Doce"), true);
    assert.equal(isLegacyPlaceholderBrandName("Renata"), true);
    assert.equal(isLegacyPlaceholderBrandName("Minha marca"), true);
    assert.equal(isLegacyPlaceholderBrandName("Sua marca"), true);
    assert.equal(isLegacyPlaceholderBrandName("Padaria Aurora"), false);
  });
});

describe("returnTo, relogin e inferência de URL", () => {
  it("sanitiza returnTo e evita loops ou redirects externos", () => {
    assert.equal(sanitizeOnboardingReturnTo("/admin/estudio"), "/admin/estudio");
    assert.equal(sanitizeOnboardingReturnTo("/admin/modelos?tab=fav"), "/admin/modelos?tab=fav");
    assert.equal(sanitizeOnboardingReturnTo("//evil.com/admin/inicio"), "/admin/inicio");
    assert.equal(sanitizeOnboardingReturnTo("https://evil.com/admin/inicio"), "/admin/inicio");
    assert.equal(sanitizeOnboardingReturnTo("/admin/login"), "/admin/inicio");
    assert.equal(sanitizeOnboardingReturnTo("/admin/login?next=/admin/estudio"), "/admin/inicio");
    assert.equal(sanitizeOnboardingReturnTo("/admin/boas-vindas"), "/admin/inicio");
    assert.equal(sanitizeOnboardingReturnTo("/admin/boas-vindas?resume=1"), "/admin/inicio");
    assert.equal(sanitizeOnboardingReturnTo("/site/abc"), "/admin/inicio");
  });

  it("monta link de relogin preservando resume=1 e returnTo", () => {
    assert.equal(
      buildOnboardingReloginHref("/admin/inicio"),
      `/admin/login?next=${encodeURIComponent("/admin/boas-vindas?resume=1")}`,
    );
    assert.equal(
      buildOnboardingReloginHref("/admin/modelos"),
      `/admin/login?next=${encodeURIComponent("/admin/boas-vindas?resume=1&returnTo=%2Fadmin%2Fmodelos")}`,
    );
  });

  it("infere nome da marca a partir de URLs válidas e rejeita inválidas", () => {
    assert.equal(inferBrandNameFromUrl("www.atelie-sol.com.br"), "Atelie Sol");
    assert.equal(inferBrandNameFromUrl("https://cafe_da_vila.app/cardapio"), "Cafe Da Vila");
    assert.equal(inferBrandNameFromUrl("javascript:alert(1)"), "");
    assert.equal(inferBrandNameFromUrl(""), "");
  });
});

describe("classifyOnboardingError", () => {
  it("classifica 401, 409, WORKSPACE_MISMATCH em 403 e erros de rede/5xx", () => {
    assert.deepEqual(
      classifyOnboardingError(Object.assign(new Error("Não autorizado."), { status: 401 })),
      { kind: "unauthorized", status: 401, message: "Não autorizado." },
    );
    assert.deepEqual(
      classifyOnboardingError(Object.assign(new Error("Conflito."), { status: 409, currentWorkspaceName: "Loja Sul" })),
      { kind: "workspace_mismatch", status: 409, message: "Conflito.", serverWorkspaceName: "Loja Sul" },
    );
    assert.deepEqual(
      classifyOnboardingError(Object.assign(new Error("Espaço divergente."), { status: 403, code: "WORKSPACE_MISMATCH" })),
      { kind: "workspace_mismatch", status: 403, message: "Espaço divergente." },
    );
    assert.deepEqual(
      classifyOnboardingError(Object.assign(new Error("Erro interno."), { status: 500 })),
      { kind: "network", status: 500, message: "Erro interno." },
    );
    assert.deepEqual(
      classifyOnboardingError(new TypeError("Failed to fetch")),
      { kind: "network", message: "Failed to fetch" },
    );
  });
});
