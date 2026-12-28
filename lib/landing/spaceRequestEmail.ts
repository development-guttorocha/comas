import { spaceApproverEmail } from "@/lib/workspaces/approver";
import { APPROVAL_DAYS, SOCIAL_FIELDS, SPACE_HOST, type SpaceRequest } from "./spaceRequest";

// Same sender as the login e-mails; falls back to Resend's test sender while the domain isn't verified.
const DEFAULT_FROM = "izibizi <oi@guttorocha.com.br>";
const FALLBACK_FROM = "izibizi <onboarding@resend.dev>";
const TIMEOUT_MS = 12_000;

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Where requests go: SPACE_REQUEST_EMAIL when set, otherwise the person who approves them. */
export function spaceRequestInbox(): string {
  return process.env.SPACE_REQUEST_EMAIL?.trim() || spaceApproverEmail();
}

const platformUrl = (path: string) =>
  `${(process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://izibizi.app").replace(/\/+$/, "")}${path}`;

const button = (href: string, label: string) =>
  `<p style="margin:20px 0 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#190701;color:#F1EFE8;font-size:14px;font-weight:700;text-decoration:none">${label}</a></p>`;

export const REVIEW_PATH = "/admin/espacos?aba=pedidos";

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
    ${button(platformUrl(REVIEW_PATH), "Ver pedidos")}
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
    <p style="margin:0 0 12px;font-size:15px">O primeiro espaço de cada pessoa é gratuito. Do segundo em diante, o espaço é pago, e a gente combina o valor com você antes de liberar.</p>
    <p style="margin:18px 0 0;color:#7A6E66;font-size:13px">Não foi você que pediu? É só ignorar este e-mail.</p>
  `);
  return send({ to: req.email, subject: "Recebemos seu pedido de espaço no izibizi", html, replyTo: spaceRequestInbox() || undefined });
}

/** A signed-in person asked for another space. */
export async function sendPanelRequestToTeam(req: { slug: string; name: string; email: string; plan: "free" | "paid" }): Promise<boolean> {
  const html = wrap(`
    <h2 style="margin:0 0 4px;font-size:20px">Novo pedido de espaço</h2>
    <p style="margin:0 0 18px;color:#4A3F38;font-size:14px">${req.plan === "paid" ? "Esta pessoa já tem um espaço, então este é pago. Combine o valor antes de aprovar." : "É o primeiro espaço desta pessoa, então é gratuito."}</p>
    <table style="border-collapse:collapse;width:100%;background:#fff;border:1px solid #E2DCD2;border-radius:12px;padding:12px 16px">
      ${row("Nome do espaço", req.name)}
      ${row("Endereço", `${SPACE_HOST}/${req.slug}`)}
      ${row("E-mail", req.email)}
    </table>
    ${button(platformUrl(REVIEW_PATH), "Ver pedidos")}
  `);
  return send({ to: spaceRequestInbox(), subject: `[izibizi] Pedido de espaço: ${req.slug}`, html, replyTo: req.email });
}

export async function sendSpaceApproved(to: string, space: { id: string; name: string }): Promise<boolean> {
  const html = wrap(`
    <h2 style="margin:0 0 12px;font-size:20px">Seu espaço está pronto</h2>
    <p style="margin:0 0 12px;font-size:15px"><strong>${escapeHtml(space.name)}</strong> foi aprovado e fica em ${SPACE_HOST}/${escapeHtml(space.id)}.</p>
    <p style="margin:0;font-size:15px">Entre com este e-mail. A gente manda um código na hora, sem senha.</p>
    ${button(platformUrl("/admin/espacos"), "Entrar no izibizi")}
  `);
  return send({ to, subject: "Seu espaço no izibizi está pronto", html, replyTo: spaceRequestInbox() });
}

export async function sendSpaceRejected(to: string, slug: string, reason: string | null): Promise<boolean> {
  const html = wrap(`
    <h2 style="margin:0 0 12px;font-size:20px">Sobre o seu pedido de espaço</h2>
    <p style="margin:0 0 12px;font-size:15px">O pedido de <strong>${SPACE_HOST}/${escapeHtml(slug)}</strong> não foi aprovado.</p>
    ${reason ? `<p style="margin:0 0 12px;font-size:15px">${escapeHtml(reason)}</p>` : ""}
    <p style="margin:0;font-size:15px">Se quiser conversar sobre isso, é só responder este e-mail.</p>
  `);
  return send({ to, subject: "Sobre o seu pedido de espaço no izibizi", html, replyTo: spaceRequestInbox() });
}
