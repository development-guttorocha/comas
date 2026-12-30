/**
 * "Publicar sem botões de contato" é uma escolha, não uma pendência: a página
 * não mostra WhatsApp, e-mail nem telefone, e o admin não cobra configuração.
 */
import type { SiteDocumentV2 } from "./schema";
import { isWhatsAppUrl } from "./whatsapp";

export function isContactOptedOut(doc: Pick<SiteDocumentV2, "publishWithoutContact" | "pilot">): boolean {
  return doc.publishWithoutContact === true || doc.pilot?.contactChannel === "none";
}

const LINK_KEYS = new Set(["href", "ctaHref", "linkHref"]);

function isContactHref(href: string): boolean {
  return /^\s*(mailto|tel):/i.test(href) || isWhatsAppUrl(href);
}

function blankContactLinks<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => blankContactLinks(item)) as T;
  if (!value || typeof value !== "object") return value;
  const copy = Object.fromEntries(
    Object.entries(value).map(([key, nested]) => [
      key,
      LINK_KEYS.has(key) && typeof nested === "string" && isContactHref(nested) ? "" : blankContactLinks(nested),
    ]),
  );
  // No feed, sem o link o rótulo ("Falar no WhatsApp") iria para o perfil do Instagram: volta o padrão.
  if ("linkLabel" in copy && copy.linkHref === "" && (value as { linkHref?: string }).linkHref) copy.linkLabel = "";
  return copy as T;
}

/** Cópia do documento só para renderizar: sem dados nem links de contato. O rascunho não muda. */
export function withoutContactLinks(doc: SiteDocumentV2): SiteDocumentV2 {
  return {
    ...doc,
    contact: { ...doc.contact, email: "", whatsappNumber: "", whatsappUrl: "" },
    header: blankContactLinks(doc.header),
    blocks: blankContactLinks(doc.blocks),
    ...(doc.projects ? { projects: blankContactLinks(doc.projects) } : {}),
  };
}
