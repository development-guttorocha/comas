import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const CONNECT_COOKIE = "comas_zernio_connect";
export const CONNECT_TTL_SECONDS = 600;
export const CALLBACK_PATH = "/api/social/zernio/connect/callback";
export const SETTINGS_PATH = "/admin/integracoes/zernio";

function sign(value: string, binding: string, secret: string) {
  return createHmac("sha256", secret)
    .update(JSON.stringify(["comas-zernio-connect-v1", value, binding]))
    .digest("hex");
}

export function makeConnectState(binding: string, secret: string, now = Date.now()) {
  const nonce = randomBytes(24).toString("hex");
  const value = nonce + "." + (now + CONNECT_TTL_SECONDS * 1000);
  return { nonce, cookie: value + "." + sign(value, binding, secret) };
}

export function validConnectState(
  nonce: string | null, cookie: string | undefined, binding: string, secret: string, now = Date.now(),
) {
  if (!cookie || !/^[a-f0-9]{48}\.\d{13}\.[a-f0-9]{64}$/.test(cookie)) return false;
  const [expectedNonce, deadline, signature] = cookie.split(".");
  if (expectedNonce !== nonce || Number(deadline) <= now) return false;
  const expected = sign(expectedNonce + "." + deadline, binding, secret);
  return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
}
