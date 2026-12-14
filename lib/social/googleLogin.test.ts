import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createLoginState,
  emailFromIdToken,
  exchangeLoginCode,
  getGoogleLoginConfig,
  loginAuthorizationUrl,
  verifyLoginState,
} from "./googleLogin";

const env = { GOOGLE_OAUTH_CLIENT_ID: "client", GOOGLE_OAUTH_CLIENT_SECRET: "secret", AUTH_SECRET: "k" } as unknown as NodeJS.ProcessEnv;

function idToken(claims: Record<string, unknown>): string {
  const b = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b({ alg: "RS256" })}.${b(claims)}.sig`;
}
const valid = { iss: "https://accounts.google.com", aud: "client", exp: Math.floor(Date.now() / 1000) + 300, email: "Gutto@Example.com", email_verified: true };

describe("Entrar com Google", () => {
  it("returns to the same host it started from, asking only for the e-mail", () => {
    const config = getGoogleLoginConfig(env, "https://dotcomas.vercel.app");
    assert.equal(config?.redirectUri, "https://dotcomas.vercel.app/api/auth/google/callback");
    assert.equal(getGoogleLoginConfig(env, "https://comas-sepia.vercel.app")?.redirectUri, "https://comas-sepia.vercel.app/api/auth/google/callback");
    assert.equal(getGoogleLoginConfig(env, "http://evil.example"), null);
    assert.equal(getGoogleLoginConfig({ AUTH_SECRET: "k" } as unknown as NodeJS.ProcessEnv, "https://dotcomas.vercel.app"), null);
    const url = new URL(loginAuthorizationUrl(config!, "nonce"));
    assert.equal(url.searchParams.get("scope"), "openid email");
    assert.equal(url.searchParams.get("state"), "nonce");
  });

  it("keeps the next path in a signed state that cannot be swapped or reused late", () => {
    const { state, cookie } = createLoginState("/admin/site", "k");
    assert.equal(verifyLoginState(state, cookie, "k"), "/admin/site");
    assert.equal(verifyLoginState("outro", cookie, "k"), null);
    assert.equal(verifyLoginState(state, cookie, "outra-chave"), null);
    const [n, e, , s] = cookie.split(".");
    const forged = `${n}.${e}.${Buffer.from("https://evil.example").toString("base64url")}.${s}`;
    assert.equal(verifyLoginState(state, forged, "k"), null);
    assert.equal(verifyLoginState(state, cookie, "k", Date.now() + 11 * 60 * 1000), null);
  });

  it("accepts only a verified e-mail issued by Google for this client", () => {
    assert.equal(emailFromIdToken(idToken(valid), "client"), "gutto@example.com");
    assert.throws(() => emailFromIdToken(idToken({ ...valid, aud: "outro" }), "client"));
    assert.throws(() => emailFromIdToken(idToken({ ...valid, iss: "https://evil.example" }), "client"));
    assert.throws(() => emailFromIdToken(idToken({ ...valid, email_verified: false }), "client"));
    assert.throws(() => emailFromIdToken(idToken({ ...valid, exp: 1 }), "client"));
  });

  it("exchanges the code with the same return address", async () => {
    const config = getGoogleLoginConfig(env, "https://dotcomas.vercel.app")!;
    let sent: URLSearchParams | null = null;
    const fetcher = (async (_url: string, init: RequestInit) => {
      sent = init.body as URLSearchParams;
      return new Response(JSON.stringify({ id_token: idToken(valid) }), { status: 200 });
    }) as unknown as typeof fetch;
    assert.equal(await exchangeLoginCode(config, "abc", fetcher), "gutto@example.com");
    assert.equal(sent!.get("redirect_uri"), "https://dotcomas.vercel.app/api/auth/google/callback");
    const failing = (async () => new Response("{}", { status: 400 })) as unknown as typeof fetch;
    await assert.rejects(exchangeLoginCode(config, "abc", failing));
  });
});
