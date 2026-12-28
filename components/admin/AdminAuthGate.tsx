"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { SocialSession } from "@/lib/social/auth";
import { LogoMark } from "./icons";
import styles from "./admin.module.css";
import {
  Accent,
  GoogleIcon,
  LoginHeading,
  LoginLayout,
  LoginNotice,
  loginField,
  loginLabel,
  loginPrimary,
  loginSecondary,
  loginTextButton,
} from "./login/LoginLayout";

let cachedSession: SocialSession | null = null;

export function clearCachedSession() {
  cachedSession = null;
}

export function getCachedEmail(): string | undefined {
  return cachedSession?.email;
}

/** The space this session works in and the others the person can switch to. */
export function getCachedSpaces(): Pick<SocialSession, "workspace" | "workspaces"> {
  return { workspace: cachedSession?.workspace, workspaces: cachedSession?.workspaces };
}

export async function logoutAdminSession() {
  try {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
      cache: "no-store",
    });
  } catch {
    // Even if network fails, clear client state and navigate to /admin/login.
  }
  cachedSession = null;
  window.location.replace("/admin/login");
}

function safeClientNextPath(raw: string | undefined): string {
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

const ENV_HINTS: Record<string, string> = {
  ALLOWED_ADMIN_EMAILS: "Lista de e-mails autorizados separados por vírgula (ex.: voce@dominio.com).",
  RESEND_API_KEY: "Chave da API do Resend para envio do código de 6 dígitos por e-mail.",
};

export function AdminLoginScreen({
  initialSession,
  nextPath = "/admin/estudio",
  onAuthenticated,
  googleLogin = false,
  initialError = "",
}: {
  initialSession?: SocialSession;
  nextPath?: string;
  onAuthenticated?: () => void;
  /** Shows "Entrar com Google" (the platform's Google client is configured). */
  googleLogin?: boolean;
  initialError?: string;
}) {
  const router = useRouter();
  const [session, setSession] = useState<SocialSession | null>(initialSession ?? null);
  const [emailInput, setEmailInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [error, setError] = useState(initialError);
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const refreshConfig = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as SocialSession | null;
      if (data) {
        setSession(data);
        if (data.authenticated) {
          cachedSession = data;
          if (onAuthenticated) {
            onAuthenticated();
          } else {
            window.location.replace(safeClientNextPath(nextPath));
          }
        }
      }
    } catch {
      setError("Não foi possível verificar o status da autenticação.");
    } finally {
      setBusy(false);
    }
  }, [nextPath, onAuthenticated]);

  useEffect(() => {
    if (!initialSession) {
      void refreshConfig();
    }
  }, [initialSession, refreshConfig]);

  async function sendCode(emailToUse: string) {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request_code", email: emailToUse }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        challengeToken?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeToken) {
        throw new Error(data.error || "Não foi possível enviar o código.");
      }
      setChallengeToken(data.challengeToken);
      setCodeInput("");
      setInfo("Código enviado! Verifique sua caixa de entrada e o spam.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar o código.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestCode(e: React.FormEvent) {
    e.preventDefault();
    await sendCode(emailInput);
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    // The button stays dark and clickable; an incomplete code gets a clear message instead.
    if (codeInput.replace(/\D+/g, "").length !== 6) {
      setError("Digite os 6 dígitos do código que chegou no seu e-mail.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_code",
          challengeToken,
          code: codeInput,
        }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        email?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Código inválido.");
      }
      cachedSession = null;
      if (onAuthenticated) {
        onAuthenticated();
      } else {
        const destination = safeClientNextPath(nextPath);
        router.replace(destination);
        router.refresh();
        window.location.replace(destination);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Código inválido.");
      setBusy(false);
    }
  }

  const missingEnv = session?.missingEnv ?? [];
  const configured = session ? session.configured : true;
  const googleHref = `/api/auth/google/start?next=${encodeURIComponent(safeClientNextPath(nextPath))}`;

  return (
    <LoginLayout>
      <section aria-label="Entrar no izibizi" className="grid gap-8">
        {!session ? (
          <>
            <LoginHeading lead="Só um instante.">
              Entre no seu <Accent>espaço</Accent>
            </LoginHeading>
            <p className="flex items-center gap-3 text-sm text-[#7A6E66]" role="status">
              <span className="size-4 animate-spin rounded-full border-2 border-[#D5CDC2] border-t-[#190701]" aria-hidden />
              Verificando sessão…
            </p>
          </>
        ) : !configured ? (
          <>
            <LoginHeading lead="O acesso fica bloqueado até as variáveis de autenticação estarem definidas no .env.local (local) ou na Vercel (produção).">
              Falta <Accent>configurar</Accent> o acesso
            </LoginHeading>
            <div className="grid gap-3">
              <LoginNotice tone="warn">Configuração necessária</LoginNotice>
              <ul className="grid gap-2">
                {missingEnv.map(envName => (
                  <li key={envName} className="grid gap-1 rounded-xl border border-[#E2DCD2] bg-white px-4 py-3">
                    <code className="font-[family-name:var(--font-studio-mono)] text-xs font-bold text-[#190701]">{envName}</code>
                    <span className="text-xs leading-relaxed text-[#7A6E66]">
                      {ENV_HINTS[envName] ?? "Obrigatória para autenticação."}
                    </span>
                  </li>
                ))}
              </ul>
              {error ? <LoginNotice tone="bad">{error}</LoginNotice> : null}
              <button
                type="button"
                className={loginPrimary}
                disabled={busy}
                aria-busy={busy}
                onClick={() => void refreshConfig()}
              >
                {busy ? "Verificando…" : "Verificar novamente"}
              </button>
            </div>
          </>
        ) : !challengeToken ? (
          <>
            <LoginHeading lead="Sem senha: enviamos um código de 6 dígitos para o seu e-mail.">
              Entre no seu <Accent>espaço</Accent>
            </LoginHeading>
            <div className="grid gap-5">
              {googleLogin ? (
                <>
                  <a className={loginSecondary} href={googleHref}>
                    <GoogleIcon />
                    Entrar com Google
                  </a>
                  <div className="flex items-center gap-4 text-xs font-medium text-[#7A6E66]" aria-hidden>
                    <span className="h-px flex-1 bg-[#E2DCD2]" />
                    ou com e-mail
                    <span className="h-px flex-1 bg-[#E2DCD2]" />
                  </div>
                </>
              ) : null}
              <form onSubmit={handleRequestCode} className="grid gap-4">
                <label>
                  <span className={loginLabel}>E-mail</span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    className={loginField}
                    placeholder="voce@seudominio.com"
                    value={emailInput}
                    onChange={e => setEmailInput(e.target.value)}
                    required
                    autoFocus
                  />
                </label>
                {error ? <LoginNotice tone="bad">{error}</LoginNotice> : null}
                <button type="submit" className={loginPrimary} aria-busy={busy} disabled={busy}>
                  {busy ? "Enviando código…" : "Enviar código"}
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            <LoginHeading
              lead={
                <>
                  Enviamos um código de 6 dígitos para{" "}
                  <strong className="font-semibold [overflow-wrap:anywhere] text-[#190701]">{emailInput.trim()}</strong>. Ele vale por 10 minutos.
                </>
              }
            >
              Confira o seu <Accent>e-mail</Accent>
            </LoginHeading>
            <form onSubmit={handleVerifyCode} className="grid gap-4">
              <label>
                <span className={loginLabel}>Código de 6 dígitos</span>
                <input
                  type="text"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  className={`${loginField} h-14 text-center font-[family-name:var(--font-studio-mono)] text-2xl tracking-[0.4em] placeholder:tracking-[0.4em]`}
                  placeholder="000000"
                  value={codeInput}
                  onChange={e => setCodeInput(e.target.value.replace(/[^\d\s-]/g, ""))}
                  required
                  autoFocus
                />
              </label>
              {info && !error ? <LoginNotice tone="good">{info}</LoginNotice> : null}
              {error ? <LoginNotice tone="bad">{error}</LoginNotice> : null}
              <button type="submit" className={loginPrimary} aria-busy={busy} disabled={busy}>
                {busy ? "Verificando…" : "Entrar no painel"}
              </button>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  className={loginTextButton}
                  disabled={busy}
                  onClick={() => void sendCode(emailInput)}
                >
                  Reenviar código
                </button>
                <button
                  type="button"
                  className={loginTextButton}
                  disabled={busy}
                  onClick={() => {
                    setChallengeToken("");
                    setCodeInput("");
                    setError("");
                    setInfo("");
                  }}
                >
                  Trocar e-mail
                </button>
              </div>
            </form>
          </>
        )}
      </section>
    </LoginLayout>
  );
}

export default function AdminAuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SocialSession | null>(cachedSession);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as Partial<SocialSession> | null;
      const next: SocialSession = {
        authMode: data?.authMode === "email" ? "email" : "unconfigured",
        authRequired: true,
        configured: Boolean(data?.configured),
        missingEnv: Array.isArray(data?.missingEnv) ? data.missingEnv : [],
        authenticated: res.ok && data?.authenticated === true,
        email: data?.email,
        workspace: data?.workspace,
        workspaces: data?.workspaces,
        spaceApprover: data?.spaceApprover,
      };
      cachedSession = next;
      setSession(next);
    } catch {
      // Fail closed on network/server failure — never grant unauthenticated access.
      const fallback: SocialSession = {
        authMode: "unconfigured",
        authRequired: true,
        configured: false,
        missingEnv: [],
        authenticated: false,
      };
      cachedSession = null;
      setSession(fallback);
    }
  }, []);

  useEffect(() => {
    if (!cachedSession || !cachedSession.authenticated) {
      void loadSession();
    }
  }, [loadSession]);

  useEffect(() => {
    const onLogout = () => {
      void logoutAdminSession();
    };
    window.addEventListener("admin:logout", onLogout);
    return () => window.removeEventListener("admin:logout", onLogout);
  }, []);

  if (!session) {
    return (
      <div className={styles.app} style={{ gridTemplateColumns: "1fr", gridTemplateRows: "1fr" }}>
        <div className={styles.lock} data-locked="true" style={{ background: "var(--bg)" }}>
          <div className={styles.lockCard}>
            <span className={styles.lockBadge}><LogoMark /></span>
            <span className={styles.hint}>Verificando acesso…</span>
          </div>
        </div>
      </div>
    );
  }

  if (!session.authenticated) {
    const currentPath =
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search}`
        : "/admin/estudio";
    return (
      <AdminLoginScreen
        initialSession={session}
        nextPath={currentPath}
        onAuthenticated={() => {
          cachedSession = null;
          void loadSession();
        }}
      />
    );
  }

  return <>{children}</>;
}
