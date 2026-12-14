import { getEnvAllowedEmails } from "@/lib/social/auth";
import { APPROVAL_DAYS, SOCIAL_FIELDS, SPACE_HOST, type SpaceRequest } from "./spaceRequest";

// Same sender as the login e-mails; falls back to Resend's test sender while the domain isn't verified.
const DEFAULT_FROM = "izibizi <oi@guttorocha.com.br>";
const FALLBACK_FROM = "izibizi <onboarding@resend.dev>";
const TIMEOUT_MS = 12_000;

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Where requests go: SPACE_REQUEST_EMAIL, then CREATOR_FEEDBACK_EMAIL, then the first platform admin. */
export function spaceRequestInbox(): string {
  return [process.env.SPACE_REQUEST_EMAIL, process.env.CREATOR_FEEDBACK_EMAIL, getEnvAllowedEmails()[0]]
    .map(v => v?.trim() ?? "")
    .find(Boolean) ?? "";
}

async function send(message: { to: string; subject: string; html: string; replyTo?: string }): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || !message.to) return false;
  const explicitFrom = (process.env.AUTH_FROM || process.env.LEADS_FROM || "").trim();
  const post = (from: string) =>
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  try {
    let res = await post(explicitFrom || DEFAULT_FROM);
    if (!res.ok && !explicitFrom && res.status === 403) {
      const text = await res.text().catch(() => "");
      if (/domain is not verified/i.test(text)) res = await post(FALLBACK_FROM);
    }
    return res.ok;
  } catch {
    return false;
  }
}

const wrap = (body: string) =>
  `<div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;padding:28px;color:#190701;line-height:1.6;background:#F7F6F2">${body}</div>`;

function row(label: string, value: string): string {
  return `<tr><td style="padding:6px 12px 6px 0;color:#7A6E66;font-size:13px;white-space:nowrap;vertical-align:top">${label}</td><td style="padding:6px 0;font-size:15px">${escapeHtml(value || "—")}</td></tr>`;
}

/** Sends the request to the team inbox (reply goes to the person). Returns false when it could not be sent. */
export async function sendSpaceRequestToTeam(req: SpaceRequest): Promise<boolean> {
  const html = wrap(`
    <h2 style="margin:0 0 4px;font-size:20px">Novo pedido de espaço</h2>
    <p style="margin:0 0 18px;color:#4A3F38;font-size:14px">Responda este e-mail para falar direto com quem pediu.</p>
    <table style="border-collapse:collapse;width:100%;background:#fff;border:1px solid #E2DCD2;border-radius:12px;padding:12px 16px">
      ${row("Endereço", `${SPACE_HOST}/${req.slug}`)}
      ${row("Nome", req.name)}
      ${row("E-mail", req.email)}
      ${row("Telefone", req.phone)}
      ${row("CPF/CNPJ", req.document)}
      ${SOCIAL_FIELDS.map(f => row(f.label, req[f.key] ? (f.kind === "handle" ? `@${req[f.key]}` : req[f.key]) : "")).join("")}
      ${row("Endereço postal", req.address)}
    </table>
    <p style="margin:18px 0 0;color:#7A6E66;font-size:13px">Para aprovar, crie o espaço "${escapeHtml(req.slug)}" em Espaços com ${escapeHtml(req.email)} como dono.</p>
  `);
  return send({ to: spaceRequestInbox(), subject: `[izibizi] Pedido de espaço: ${req.slug}`, html, replyTo: req.email });
}

/** Tells the person the request arrived and what happens next. */
export async function sendSpaceRequestConfirmation(req: SpaceRequest): Promise<boolean> {
  const first = req.name.split(" ")[0] ?? req.name;
  const html = wrap(`
    <h2 style="margin:0 0 12px;font-size:20px">Recebemos seu pedido, ${escapeHtml(first)}</h2>
    <p style="margin:0 0 12px;font-size:15px">Seu pedido do espaço <strong>${SPACE_HOST}/${escapeHtml(req.slug)}</strong> chegou até a gente.</p>
    <p style="margin:0 0 12px;font-size:15px">A aprovação leva até ${APPROVAL_DAYS} dias. Quando o espaço estiver pronto, você recebe um e-mail para entrar.</p>
    <p style="margin:0 0 12px;font-size:15px">O izibizi está gratuito por tempo limitado. Se planos pagos chegarem, você fica sabendo antes e só paga se escolher um.</p>
    <p style="margin:18px 0 0;color:#7A6E66;font-size:13px">Não foi você que pediu? É só ignorar este e-mail.</p>
  `);
  return send({ to: req.email, subject: "Recebemos seu pedido de espaço no izibizi", html, replyTo: spaceRequestInbox() || undefined });
}
