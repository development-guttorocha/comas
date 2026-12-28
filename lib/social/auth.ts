import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextResponse } from "next/server";
import type { Workspace, WorkspaceRole } from "@/lib/workspaces/workspaces";

export const SOCIAL_COOKIE_NAME = "comas_session";
const LEGACY_SOCIAL_COOKIE_NAME = "texto_em_ciclo_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const CODE_TTL_MS = 1000 * 60 * 10; // 10 minutes
const DEFAULT_AUTH_FROM = "izibizi <oi@guttorocha.com.br>";
const FALLBACK_RESEND_FROM = "izibizi <onboarding@resend.dev>";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type AuthMode = "email" | "unconfigured";

export type SocialSession = {
  authMode: AuthMode;
  authRequired: true;
  configured: boolean;
  missingEnv: string[];
  authenticated: boolean;
  email?: string;
  /** The workspace this session works in (set by getSocialSession after checking the membership). */
  workspace?: Workspace;
  role?: WorkspaceRole;
  /** Every workspace the person belongs to, for the switcher. */
  workspaces?: Workspace[];
  /** Listed in ALLOWED_ADMIN_EMAILS: manages the platform's keys and access. */
  platformAdmin?: boolean;
  /** Approves space requests and creates spaces (lib/workspaces/approver.ts). */
  spaceApprover?: boolean;
};

export type SessionTokenOptions = {
  /** Active workspace id stored in the cookie. */
  workspaceId?: string;
  /** The caller already checked a workspace membership, so the e-mail need not be in the env allowlist. */
  member?: boolean;
};

const TOKEN_WORKSPACE_ID = /^[a-z0-9][a-z0-9-]{1,47}$/;

function firstNonEmpty(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return "";
}

function getSigningSecret(): string {
  return firstNonEmpty(
    process.env.AUTH_SECRET,
    process.env.RESEND_API_KEY,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export function normalizeAuthEmail(raw: string): string {
  return raw.trim().toLowerCase().slice(0, 200);
}

export function normalizeOtpCode(raw: string): string {
  const digits = raw.replace(/\D+/g, "");
  return digits.length === 6 ? digits : "";
}

export function getEnvAllowedEmails(): string[] {
  return (process.env.ALLOWED_ADMIN_EMAILS ?? "")
    .split(/[,;\n]+/)
    .map(e => normalizeAuthEmail(e))
    .filter(e => EMAIL_RE.test(e));
}

export function getExtraAllowedEmails(): string[] {
  return (process.env.EXTRA_ADMIN_EMAILS ?? "")
    .split(/[,;\n]+/)
    .map(e => normalizeAuthEmail(e))
    .filter(e => EMAIL_RE.test(e));
}

export function getAllowedEmails(): string[] {
  return [...new Set([...getEnvAllowedEmails(), ...getExtraAllowedEmails()])];
}

export function isEnvAllowedEmail(email: string): boolean {
  const normalized = normalizeAuthEmail(email);
  if (!EMAIL_RE.test(normalized)) return false;
  return getEnvAllowedEmails().includes(normalized);
}

export function getMissingAuthEnv(): string[] {
  const missing: string[] = [];
  if (getAllowedEmails().length === 0) missing.push("ALLOWED_ADMIN_EMAILS");
  if (!firstNonEmpty(process.env.RESEND_API_KEY)) missing.push("RESEND_API_KEY");
  return missing;
}

export function getAuthMode(): AuthMode {
  return getMissingAuthEnv().length === 0 ? "email" : "unconfigured";
}

/** Authentication is always required (fail-closed, even when env vars are missing). */
export function isSocialAuthRequired(): true {
  return true;
}

export function isAllowedEmail(email: string): boolean {
  const normalized = normalizeAuthEmail(email);
  if (!EMAIL_RE.test(normalized)) return false;
  return getAllowedEmails().includes(normalized);
}

function safeEqual(aStr: string, bStr: string): boolean {
  if (!aStr || !bStr) return false;
  const a = Buffer.from(aStr, "utf8");
  const b = Buffer.from(bStr, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function signPayload(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

function hashOtpCode(email: string, code: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`texto-em-ciclo-otp:${normalizeAuthEmail(email)}:${code}`)
    .digest("hex");
}

export function hasValidWebhookToken(request: Request): boolean {
  const auth = request.headers.get("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const webhookSecret = firstNonEmpty(process.env.SOCIAL_WEBHOOK_SECRET);
  if (!bearer || !webhookSecret) return false;
  return safeEqual(bearer, webhookSecret);
}

export function makeSessionToken(rawEmail: string, opts: SessionTokenOptions = {}): string {
  const email = normalizeAuthEmail(rawEmail);
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error("Segredo de sessão não configurado (defina AUTH_SECRET ou RESEND_API_KEY).");
  }
  if (!isAllowedEmail(email) && opts.member !== true) {
    throw new Error("E-mail não autorizado para iniciar sessão.");
  }
  const invited = !isEnvAllowedEmail(email);
  const ws = opts.workspaceId && TOKEN_WORKSPACE_ID.test(opts.workspaceId) ? opts.workspaceId : undefined;
  const payloadB64 = Buffer.from(
    JSON.stringify({
      purpose: "session",
      email,
      exp: Date.now() + SESSION_TTL_MS,
      ...(invited ? { invited: true } : {}),
      ...(ws ? { ws } : {}),
    }),
  ).toString("base64url");
  return `${payloadB64}.${signPayload(payloadB64, secret)}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  opts?: { allowColdInvited?: boolean; signatureOnly?: boolean },
): { valid: boolean; email?: string; workspaceId?: string } {
  if (!token) return { valid: false };
  const secret = getSigningSecret();
  if (!secret) return { valid: false };

  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false };
  const [payloadB64, sig] = parts as [string, string];
  if (!safeEqual(sig, signPayload(payloadB64, secret))) return { valid: false };

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      purpose?: string;
      email?: string;
      exp?: number;
      invited?: boolean;
      ws?: string;
    };
    if (parsed.purpose !== "session") return { valid: false };
    if (typeof parsed.exp !== "number" || !Number.isFinite(parsed.exp) || Date.now() > parsed.exp) {
      return { valid: false };
    }
    if (typeof parsed.email !== "string" || !EMAIL_RE.test(normalizeAuthEmail(parsed.email))) {
      return { valid: false };
    }
    const workspaceId = typeof parsed.ws === "string" && TOKEN_WORKSPACE_ID.test(parsed.ws) ? parsed.ws : undefined;
    // The membership is checked by getSocialSession against the workspace tables; here only the signature.
    if (opts?.signatureOnly) {
      return { valid: true, email: normalizeAuthEmail(parsed.email), ...(workspaceId ? { workspaceId } : {}) };
    }
    if (isAllowedEmail(parsed.email)) {
      return { valid: true, email: normalizeAuthEmail(parsed.email) };
    }
    if (opts?.allowColdInvited && parsed.invited === true && process.env.EXTRA_ADMIN_EMAILS === undefined) {
      return { valid: true, email: normalizeAuthEmail(parsed.email) };
    }
    return { valid: false };
  } catch {
    return { valid: false };
  }
}

function peekTokenInvited(token: string): boolean {
  const payloadB64 = token.split(".")[0];
  if (!payloadB64) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as { invited?: boolean };
    return parsed?.invited === true;
  } catch {
    return false;
  }
}

function readCookieFromHeader(cookieHeader: string | null, name: string): string {
  if (!cookieHeader) return "";
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return "";
}

export function buildSocialSessionFromToken(
  token: string | undefined | null,
  opts?: { allowColdInvited?: boolean; signatureOnly?: boolean },
): SocialSession {
  const missingEnv = getMissingAuthEnv();
  const configured = missingEnv.length === 0;
  const authMode: AuthMode = configured ? "email" : "unconfigured";

  if (!configured) {
    return {
      authMode,
      authRequired: true,
      configured: false,
      missingEnv,
      authenticated: false,
    };
  }

  const verified = verifySessionToken(token, opts);
  return {
    authMode,
    authRequired: true,
    configured: true,
    missingEnv: [],
    authenticated: verified.valid,
    email: verified.valid ? verified.email : undefined,
  };
}

export function getRequestSocialSession(request: Request): SocialSession {
  const cookieHeader = request.headers.get("cookie");
  const token =
    readCookieFromHeader(cookieHeader, SOCIAL_COOKIE_NAME) ||
    readCookieFromHeader(cookieHeader, LEGACY_SOCIAL_COOKIE_NAME);
  // The proxy only gates page shells: a signed, unexpired cookie passes, and every page and API route
  // checks the workspace membership through getSocialSession before reading or writing data.
  return buildSocialSessionFromToken(token, { signatureOnly: true });
}

export function isRequestSocialAuthenticated(request: Request): boolean {
  return getRequestSocialSession(request).authenticated;
}

export async function getSocialSession(): Promise<SocialSession> {
  const store = await cookies();
  const token =
    store.get(SOCIAL_COOKIE_NAME)?.value ||
    store.get(LEGACY_SOCIAL_COOKIE_NAME)?.value ||
    "";
  if (token && peekTokenInvited(token)) {
    const { hydrateExtraAdminEmails } = await import("@/lib/admin/apiKeys");
    await hydrateExtraAdminEmails(false);
  }
  return resolveWorkspaceSession(token);
}

/** Checks the signed cookie, then the workspace membership of its e-mail; no membership, no session. */
export async function resolveWorkspaceSession(token: string | undefined | null): Promise<SocialSession> {
  const base = buildSocialSessionFromToken(token, { signatureOnly: true });
  if (!base.authenticated || !base.email) return base;
  const { envMemberships, isPlatformAdmin, listMembershipsFor, pickActiveMembership } = await import(
    "@/lib/workspaces/workspaces"
  );
  const { isSpaceApprover } = await import("@/lib/workspaces/approver");
  // A database outage must not lock the platform owners out, nor let anyone else in.
  const memberships = await listMembershipsFor(base.email).catch(() => envMemberships(base.email!));
  const preferred = verifySessionToken(token, { signatureOnly: true }).workspaceId;
  const active = pickActiveMembership(memberships, preferred);
  if (!active) {
    return { ...base, authenticated: false, email: undefined };
  }
  return {
    ...base,
    workspace: active.workspace,
    role: active.role,
    workspaces: memberships.map(m => m.workspace),
    platformAdmin: isPlatformAdmin(base.email),
    spaceApprover: isSpaceApprover(base.email),
  };
}

export async function isSocialAuthenticated(): Promise<boolean> {
  const session = await getSocialSession();
  return session.authenticated;
}

export function sanitizeNextPath(raw: string | null | undefined): string {
  const candidate = (raw ?? "").trim();
  if (
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.startsWith("/\\") ||
    candidate === "/admin" ||
    candidate === "/admin/login" ||
    candidate.startsWith("/admin/login?")
  ) {
    return "/admin/estudio";
  }
  return candidate;
}

export async function requireSocialSession(currentPath = "/admin/estudio"): Promise<SocialSession> {
  const store = await cookies();
  const hadCookie = Boolean(
    store.get(SOCIAL_COOKIE_NAME)?.value || store.get(LEGACY_SOCIAL_COOKIE_NAME)?.value,
  );
  const session = await getSocialSession();
  if (!session.authenticated) {
    const safeNext = sanitizeNextPath(currentPath);
    const params = new URLSearchParams();
    if (safeNext !== "/admin/estudio") params.set("next", safeNext);
    if (hadCookie) params.set("revoked", "1");
    const qs = params.toString();
    redirect(qs ? `/admin/login?${qs}` : "/admin/login");
  }
  return session;
}

export function setSessionCookie(res: NextResponse, email: string, opts: SessionTokenOptions = {}): void {
  res.cookies.set(SOCIAL_COOKIE_NAME, makeSessionToken(email, opts), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  for (const name of [SOCIAL_COOKIE_NAME, LEGACY_SOCIAL_COOKIE_NAME]) {
    res.cookies.set(name, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });
  }
}

async function postResendOtpEmail({
  apiKey,
  from,
  to,
  code,
}: {
  apiKey: string;
  from: string;
  to: string;
  code: string;
}): Promise<Response> {
  const formatted = `${code.slice(0, 3)} ${code.slice(3)}`;
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `Seu código de acesso: ${code} · izibizi`,
      html: `
        <div style="font-family:sans-serif;max-width:460px;margin:0 auto;padding:24px;color:#1e2a2f">
          <img src="${(process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://izibizi.app").replace(/\/+$/, "")}/brand/izibizi-logo.png" alt="izibizi" width="132" height="41" style="display:block;margin:0 0 18px;border:0" />
          <p style="margin:0 0 18px;font-size:15px;line-height:1.5">
            Use o código abaixo para entrar no painel. Ele expira em 10 minutos.
          </p>
          <div style="font-size:32px;font-weight:700;letter-spacing:6px;padding:16px 20px;background:#f7f3eb;border-radius:12px;text-align:center;color:#c85a32">
            ${formatted}
          </div>
        </div>
      `,
      text: `izibizi · Admin\n\nSeu código de acesso (válido por 10 minutos): ${code}`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
}

export async function sendLoginCode(rawEmail: string): Promise<{ challengeToken: string }> {
  const email = normalizeAuthEmail(rawEmail);
  if (!EMAIL_RE.test(email)) {
    throw new Error("Informe um endereço de e-mail válido.");
  }

  if (!isAllowedEmail(email)) {
    const { hydrateExtraAdminEmails } = await import("@/lib/admin/apiKeys");
    await hydrateExtraAdminEmails(true);
  }

  const missingEnv = getMissingAuthEnv();
  if (missingEnv.length > 0) {
    throw new Error(
      `Autenticação bloqueada: configure ${missingEnv.join(" e ")} nas variáveis de ambiente.`,
    );
  }

  if (!isAllowedEmail(email) && !(await hasWorkspaceAccess(email))) {
    throw new Error("E-mail não autorizado para este painel.");
  }

  const resendKey = firstNonEmpty(process.env.RESEND_API_KEY);
  const secret = getSigningSecret();
  if (!resendKey || !secret) {
    throw new Error("RESEND_API_KEY não configurada no servidor.");
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const exp = Date.now() + CODE_TTL_MS;
  const payloadB64 = Buffer.from(
    JSON.stringify({
      purpose: "challenge",
      email,
      exp,
      codeHash: hashOtpCode(email, code, secret),
    }),
  ).toString("base64url");
  const challengeToken = `${payloadB64}.${signPayload(payloadB64, secret)}`;

  const explicitFrom = firstNonEmpty(process.env.AUTH_FROM, process.env.LEADS_FROM);
  const primaryFrom = explicitFrom || DEFAULT_AUTH_FROM;

  let res = await postResendOtpEmail({ apiKey: resendKey, from: primaryFrom, to: email, code });
  let errText = res.ok ? "" : await res.text().catch(() => "");

  // If no custom sender was configured and the Resend account hasn't verified guttorocha.com.br,
  // retry once with Resend's sandbox sender so fresh accounts still deliver to their owner.
  if (!res.ok && !explicitFrom && res.status === 403 && /domain is not verified/i.test(errText)) {
    res = await postResendOtpEmail({ apiKey: resendKey, from: FALLBACK_RESEND_FROM, to: email, code });
    errText = res.ok ? "" : await res.text().catch(() => "");
  }

  if (!res.ok) {
    if (res.status === 403 && /only send testing emails/i.test(errText)) {
      throw new Error(
        "O Resend está em modo de teste e só envia para o dono da conta. Configure AUTH_FROM com um domínio verificado no Resend.",
      );
    }
    throw new Error(`Resend recusou o envio (${res.status}): ${errText.slice(0, 180)}`);
  }

  return { challengeToken };
}

export function verifyLoginCode(challengeToken: string, inputCode: string): { email: string } {
  const missingEnv = getMissingAuthEnv();
  if (missingEnv.length > 0) {
    throw new Error(
      `Autenticação bloqueada: configure ${missingEnv.join(" e ")} nas variáveis de ambiente.`,
    );
  }

  const cleanCode = normalizeOtpCode(inputCode);
  if (!cleanCode) {
    throw new Error("Digite os 6 dígitos do código.");
  }

  const secret = getSigningSecret();
  if (!secret) {
    throw new Error("Segredo de autenticação ausente no servidor.");
  }

  const parts = challengeToken.split(".");
  if (parts.length !== 2) {
    throw new Error("Desafio inválido. Peça um novo código.");
  }
  const [payloadB64, sig] = parts as [string, string];
  if (!safeEqual(sig, signPayload(payloadB64, secret))) {
    throw new Error("Assinatura do código inválida. Peça um novo código.");
  }

  let parsed: {
    purpose?: string;
    email?: string;
    exp?: number;
    codeHash?: string;
  };
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    throw new Error("Desafio inválido. Peça um novo código.");
  }

  if (parsed.purpose !== "challenge" || !parsed.email || typeof parsed.exp !== "number" || !parsed.codeHash) {
    throw new Error("Desafio incompleto. Peça um novo código.");
  }
  if (Date.now() > parsed.exp) {
    throw new Error("Código expirado. Peça um novo código.");
  }
  const expectedHash = hashOtpCode(parsed.email, cleanCode, secret);
  if (!safeEqual(expectedHash, parsed.codeHash)) {
    throw new Error("Código incorreto.");
  }
  return { email: normalizeAuthEmail(parsed.email) };
}

async function hasWorkspaceAccess(email: string): Promise<boolean> {
  const { listMembershipsFor } = await import("@/lib/workspaces/workspaces");
  const memberships = await listMembershipsFor(email, { fresh: true }).catch(() => []);
  return memberships.length > 0;
}

/**
 * Finishes the login: checks the code (verifyLoginCode) and that the e-mail still belongs to a workspace,
 * and returns the workspace the session starts in.
 */
export async function completeLogin(
  challengeToken: string,
  inputCode: string,
  preferredWorkspaceId?: string | null,
): Promise<{ email: string; workspaceId: string }> {
  const { email } = verifyLoginCode(challengeToken, inputCode);
  return completeVerifiedLogin(email, preferredWorkspaceId);
}

/**
 * Finishes a login whose e-mail was already proven (code by e-mail, or Google with a verified address):
 * the e-mail must still belong to a workspace, and the session starts in the preferred one when allowed.
 */
export async function completeVerifiedLogin(
  rawEmail: string,
  preferredWorkspaceId?: string | null,
): Promise<{ email: string; workspaceId: string }> {
  const email = normalizeAuthEmail(rawEmail);
  const { listMembershipsFor, pickActiveMembership } = await import("@/lib/workspaces/workspaces");
  const memberships = await listMembershipsFor(email, { fresh: true });
  const active = pickActiveMembership(memberships, preferredWorkspaceId);
  if (!active) throw new Error("E-mail não autorizado para este painel.");
  return { email, workspaceId: active.workspace.id };
}

/** The workspace id of an authenticated session (getSocialSession always sets one when it authenticates). */
export function workspaceIdOf(session: SocialSession): string {
  if (!session.authenticated || !session.workspace) throw new Error("Sessão sem espaço.");
  return session.workspace.id;
}
