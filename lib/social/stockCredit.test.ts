import assert from "node:assert/strict";
import test from "node:test";
import { isUnsplashDownloadLocation, isUnsplashImageUrl, unsplashLink } from "./stockCredit";

test("link do Unsplash leva a origem do acesso e preserva o endereço", () => {
  assert.equal(unsplashLink("https://unsplash.com/@ana"), "https://unsplash.com/@ana?utm_source=izibizi&utm_medium=referral");
  assert.equal(unsplashLink(undefined), "https://unsplash.com/?utm_source=izibizi&utm_medium=referral");
  assert.equal(unsplashLink("nada"), "https://unsplash.com/?utm_source=izibizi&utm_medium=referral");
});

test("só fotos servidas pelo Unsplash ficam no endereço original", () => {
  assert.equal(isUnsplashImageUrl("https://images.unsplash.com/photo-1?w=1080"), true);
  assert.equal(isUnsplashImageUrl("https://images.unsplash.com.exemplo.com/photo-1"), false);
  assert.equal(isUnsplashImageUrl("https://upload.wikimedia.org/a.jpg"), false);
});

test("a chave só acompanha o aviso de download da API do Unsplash", () => {
  assert.equal(isUnsplashDownloadLocation("https://api.unsplash.com/photos/LBI7cgq3pbM/download?ixid=abc"), true);
  for (const url of ["https://exemplo.com/photos/a/download", "http://api.unsplash.com/photos/a/download", "https://api.unsplash.com/me", "https://api.unsplash.com@exemplo.com/photos/a/download", ""]) {
    assert.equal(isUnsplashDownloadLocation(url), false, url);
  }
});
