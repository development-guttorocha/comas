import type { SiteOfferItem, SitePage } from "./model";

export type WhatsAppValidation = {
  valid: boolean;
  empty: boolean;
  digits: string;
  error?: string;
};

export type SiteWhatsAppAudit = {
  effectiveNumber: string;
  source: "page" | "brand" | "none";
  invalidPageNumber: string | null;
  unconfiguredLocations: string[];
  hasIssues: boolean;
};

const VALID_WHATSAPP_DIGITS = /^[1-9]\d{9,14}$/;
const WHATSAPP_URL_PATTERN =
  /^(?:https?:\/\/)?(?:(?:www\.)?wa\.me|(?:api\.|web\.)?whatsapp\.com\/send)(?:[/?#]|$)/i;
const INVALID_NUMBER_ERROR =
  "Informe um número de WhatsApp válido com DDD (ex.: (11) 99999-8888 ou 5511999998888).";

function stripItalicMarks(text: string): string {
  return text.replace(/_([^_]+)_/g, "$1").trim();
}

function normalizePhoneDigits(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) return "";

  const explicitIntl = trimmed.startsWith("+") || trimmed.startsWith("00");
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";

  if (trimmed.startsWith("00") && digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  // Apply Brazil's country code (55) when a local 10/11-digit DDD+number is typed without prefix.
  if (!explicitIntl && (digits.length === 10 || digits.length === 11) && !digits.startsWith("0")) {
    digits = `55${digits}`;
  }

  return digits;
}

export function isWhatsAppUrl(href?: string | null): boolean {
  const trimmed = (href ?? "").trim();
  return Boolean(trimmed && WHATSAPP_URL_PATTERN.test(trimmed));
}

export function extractWhatsAppPhone(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";

  if (isWhatsAppUrl(trimmed)) {
    try {
      const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
      const host = parsed.hostname.toLowerCase();
      if (host === "wa.me" || host === "www.wa.me") {
        const segment = decodeURIComponent(parsed.pathname.replace(/^\/+/, "").split("/")[0] ?? "");
        return normalizePhoneDigits(segment);
      }
      const phoneParam = parsed.searchParams.get("phone") ?? "";
      return normalizePhoneDigits(phoneParam);
    } catch {
      return "";
    }
  }

  // Avoid extracting digits from unrelated URLs if pasted into a phone field.
  if (/^https?:\/\//i.test(trimmed)) return "";

  return normalizePhoneDigits(trimmed);
}

export function validateWhatsAppNumber(raw?: string | null): WhatsAppValidation {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return { valid: false, empty: true, digits: "" };
  }

  const digits = extractWhatsAppPhone(trimmed);
  if (!VALID_WHATSAPP_DIGITS.test(digits)) {
    return {
      valid: false,
      empty: false,
      digits,
      error: INVALID_NUMBER_ERROR,
    };
  }

  return { valid: true, empty: false, digits };
}

export function isBrokenWhatsAppHref(href?: string | null): boolean {
  return isWhatsAppUrl(href) && !validateWhatsAppNumber(href).valid;
}

export function extractWhatsAppMessageFromUrl(href?: string | null): string {
  const trimmed = (href ?? "").trim();
  if (!isWhatsAppUrl(trimmed)) return "";
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return parsed.searchParams.get("text")?.trim() ?? "";
  } catch {
    return "";
  }
}

export function buildWhatsAppUrl(numberOrUrl: string | null | undefined, message?: string): string {
  const check = validateWhatsAppNumber(numberOrUrl);
  if (!check.valid) return "";

  const base = `https://wa.me/${check.digits}`;
  const cleanMessage = message?.trim();
  return cleanMessage ? `${base}?text=${encodeURIComponent(cleanMessage)}` : base;
}

export function buildOfferWhatsAppMessage(offerTitle: string, pageContext?: string): string {
  const cleanTitle = stripItalicMarks(offerTitle);
  if (cleanTitle) {
    return `Olá! Gostaria de saber mais sobre ${cleanTitle}.`;
  }
  const cleanContext = stripItalicMarks(pageContext ?? "");
  return `Olá! Vim pela página ${cleanContext || "do site"} e gostaria de mais informações.`;
}

export function resolveEffectiveWhatsAppNumber(
  page: { contact?: Pick<SitePage["contact"], "whatsappNumber" | "whatsappUrl"> },
  brandWhatsApp?: string | null,
): string {
  for (const candidate of [page.contact?.whatsappNumber, page.contact?.whatsappUrl, brandWhatsApp]) {
    const check = validateWhatsAppNumber(candidate);
    if (check.valid) return check.digits;
  }
  return "";
}

export function isDynamicWhatsAppCta(href?: string | null, whatsappMessage?: string): boolean {
  const trimmed = (href ?? "").trim();
  return isBrokenWhatsAppHref(trimmed) || (!trimmed && whatsappMessage !== undefined);
}

export function isWhatsAppCta(href?: string | null, whatsappMessage?: string): boolean {
  return isWhatsAppUrl(href) || isDynamicWhatsAppCta(href, whatsappMessage);
}

export function updateCtaHrefValue(
  prev: { href?: string; whatsappMessage?: string },
  nextHref: string,
): { href: string; whatsappMessage?: string } {
  const trimmed = nextHref.trim();
  if (isWhatsAppUrl(trimmed)) {
    const urlMsg = extractWhatsAppMessageFromUrl(trimmed);
    if (urlMsg) {
      return { href: nextHref, whatsappMessage: urlMsg };
    }
    return {
      href: nextHref,
      ...(prev.whatsappMessage !== undefined ? { whatsappMessage: prev.whatsappMessage } : {}),
    };
  }

  if (!trimmed) {
    if (prev.whatsappMessage !== undefined) {
      return { href: "", whatsappMessage: prev.whatsappMessage };
    }
    if (isWhatsAppUrl(prev.href)) {
      return { href: "", whatsappMessage: extractWhatsAppMessageFromUrl(prev.href) };
    }
    return { href: "", whatsappMessage: undefined };
  }

  return { href: nextHref, whatsappMessage: undefined };
}

export function updateCtaWhatsAppMessage(
  prev: { href?: string; whatsappMessage?: string },
  nextMessage: string,
): { href: string; whatsappMessage: string } {
  const trimmedHref = (prev.href ?? "").trim();
  if (isWhatsAppUrl(trimmedHref)) {
    const own = validateWhatsAppNumber(trimmedHref);
    if (own.valid) {
      return {
        href: buildWhatsAppUrl(own.digits, nextMessage),
        whatsappMessage: nextMessage,
      };
    }
  }
  return { href: "", whatsappMessage: nextMessage };
}

export function linkCtaToWhatsApp(defaultMessage: string): { href: string; whatsappMessage: string } {
  return { href: "", whatsappMessage: defaultMessage };
}

export function unlinkCtaFromWhatsApp(prevHref?: string): { href: string; whatsappMessage: undefined } {
  return {
    href: isWhatsAppUrl(prevHref) ? "" : (prevHref ?? ""),
    whatsappMessage: undefined,
  };
}

export function resolveSiteCtaHref(input: {
  href?: string;
  whatsappMessage?: string;
  defaultMessage?: string;
  effectiveWhatsApp?: string;
}): string | null {
  const raw = (input.href ?? "").trim();
  const hasExplicitMessage = input.whatsappMessage !== undefined;
  const customMessage = input.whatsappMessage?.trim() ?? "";
  const defaultMessage = input.defaultMessage?.trim() ?? "";

  if (isDynamicWhatsAppCta(raw, input.whatsappMessage)) {
    const effective = validateWhatsAppNumber(input.effectiveWhatsApp);
    if (!effective.valid) return null;
    const msg = customMessage || extractWhatsAppMessageFromUrl(raw) || defaultMessage;
    return buildWhatsAppUrl(effective.digits, msg);
  }

  if (!raw) return null;

  if (isWhatsAppUrl(raw)) {
    const own = validateWhatsAppNumber(raw);
    if (!own.valid) return null;
    const urlMessage = extractWhatsAppMessageFromUrl(raw);
    const msg = customMessage || (hasExplicitMessage ? "" : urlMessage) || defaultMessage;
    return buildWhatsAppUrl(own.digits, msg);
  }

  if (
    raw.startsWith("#") ||
    (raw.startsWith("/") && !raw.startsWith("//")) ||
    /^https?:\/\//i.test(raw) ||
    /^mailto:/i.test(raw)
  ) {
    return raw;
  }

  return `https://${raw}`;
}

export function auditSitePageWhatsApp(
  page: SitePage,
  brandWhatsApp?: string | null,
): SiteWhatsAppAudit {
  const pageNumRaw = (page.contact.whatsappNumber ?? "").trim();
  const pageUrlRaw = (page.contact.whatsappUrl ?? "").trim();

  let invalidPageNumber: string | null = null;
  let pageDigits = "";

  if (pageNumRaw) {
    const check = validateWhatsAppNumber(pageNumRaw);
    if (check.valid) pageDigits = check.digits;
    else invalidPageNumber = check.error ?? INVALID_NUMBER_ERROR;
  } else if (pageUrlRaw && !isBrokenWhatsAppHref(pageUrlRaw)) {
    const check = validateWhatsAppNumber(pageUrlRaw);
    if (check.valid) pageDigits = check.digits;
    else invalidPageNumber = check.error ?? INVALID_NUMBER_ERROR;
  }

  const brandCheck = validateWhatsAppNumber(brandWhatsApp);
  const effectiveNumber = pageDigits || (brandCheck.valid ? brandCheck.digits : "");
  const source: SiteWhatsAppAudit["source"] = pageDigits
    ? "page"
    : brandCheck.valid
      ? "brand"
      : "none";

  const unconfiguredLocations: string[] = [];
  if (!effectiveNumber) {
    if (
      page.hero.ctaLabel.trim() &&
      isDynamicWhatsAppCta(page.hero.ctaHref, page.hero.ctaWhatsappMessage)
    ) {
      unconfiguredLocations.push("Botão principal da capa");
    }

    if (
      page.hero.secondaryLabel?.trim() &&
      isDynamicWhatsAppCta(page.hero.secondaryHref, page.hero.secondaryWhatsappMessage)
    ) {
      unconfiguredLocations.push("Botão secundário da capa");
    }

    if (page.offers.enabled) {
      for (const item of page.offers.items) {
        if (isDynamicWhatsAppCta(item.ctaHref, item.whatsappMessage)) {
          const label = stripItalicMarks(item.title) || "sem título";
          unconfiguredLocations.push(`Oferta "${label}"`);
        }
      }
    }

    if (isBrokenWhatsAppHref(page.contact.whatsappUrl)) {
      unconfiguredLocations.push("Rodapé (WhatsApp)");
    }
  }

  return {
    effectiveNumber,
    source,
    invalidPageNumber,
    unconfiguredLocations,
    hasIssues: Boolean(invalidPageNumber) || unconfiguredLocations.length > 0,
  };
}

export function applyWhatsAppToPage(
  page: SitePage,
  _brandWhatsApp?: string | null,
  options?: { overwriteExistingWhatsApp?: boolean },
): SitePage {
  const pageNumCheck = validateWhatsAppNumber(page.contact.whatsappNumber);
  const pageUrlCheck = validateWhatsAppNumber(page.contact.whatsappUrl);
  const pageDigits = pageNumCheck.valid ? pageNumCheck.digits : pageUrlCheck.valid ? pageUrlCheck.digits : "";
  const brandContext = stripItalicMarks(page.seo.title || page.name || "do site");
  const overwrite = Boolean(options?.overwriteExistingWhatsApp);

  const resolveField = (
    href: string | undefined,
    whatsappMessage: string | undefined,
    defaultMessage: string,
  ): { href: string; whatsappMessage?: string } => {
    const trimmedHref = (href ?? "").trim();
    const broken = isBrokenWhatsAppHref(trimmedHref);
    const existingWa = isWhatsAppUrl(trimmedHref);
    const hasExplicitMessage = whatsappMessage !== undefined;
    const trimmedMessage = whatsappMessage?.trim();
    const urlMsg = extractWhatsAppMessageFromUrl(trimmedHref);

    if (broken || (!trimmedHref && hasExplicitMessage) || (overwrite && existingWa)) {
      const msg = hasExplicitMessage ? (trimmedMessage ?? "") : urlMsg || defaultMessage;
      return {
        href: "",
        whatsappMessage: msg,
      };
    }

    if (existingWa) {
      const own = validateWhatsAppNumber(trimmedHref);
      if (!own.valid) {
        return {
          href: "",
          whatsappMessage: trimmedMessage || defaultMessage,
        };
      }
      const msg = hasExplicitMessage ? (trimmedMessage ?? "") : urlMsg;
      return {
        href: buildWhatsAppUrl(own.digits, msg),
        ...(hasExplicitMessage ? { whatsappMessage: trimmedMessage ?? "" } : {}),
      };
    }

    return { href: trimmedHref };
  };

  const primary = resolveField(
    page.hero.ctaHref,
    page.hero.ctaWhatsappMessage,
    "Olá! Vim pelo site e gostaria de mais informações.",
  );
  const secondary = resolveField(
    page.hero.secondaryHref,
    page.hero.secondaryWhatsappMessage,
    "Olá! Gostaria de falar no WhatsApp.",
  );

  const nextHero: SitePage["hero"] = {
    ...page.hero,
    ctaHref: primary.href,
    secondaryHref: secondary.href,
  };
  if (primary.whatsappMessage !== undefined) {
    nextHero.ctaWhatsappMessage = primary.whatsappMessage;
  } else {
    delete nextHero.ctaWhatsappMessage;
  }
  if (secondary.whatsappMessage !== undefined) {
    nextHero.secondaryWhatsappMessage = secondary.whatsappMessage;
  } else {
    delete nextHero.secondaryWhatsappMessage;
  }

  const nextItems: SiteOfferItem[] = page.offers.items.map(item => {
    const resolved = resolveField(
      item.ctaHref,
      item.whatsappMessage,
      buildOfferWhatsAppMessage(item.title, brandContext),
    );
    const nextItem: SiteOfferItem = {
      ...item,
      ctaHref: resolved.href,
    };
    if (resolved.whatsappMessage !== undefined) {
      nextItem.whatsappMessage = resolved.whatsappMessage;
    } else {
      delete nextItem.whatsappMessage;
    }
    return nextItem;
  });

  const nextContactUrl = pageDigits ? buildWhatsAppUrl(pageDigits) : "";

  return {
    ...page,
    hero: nextHero,
    offers: {
      ...page.offers,
      items: nextItems,
    },
    contact: {
      ...page.contact,
      whatsappNumber: pageDigits || (page.contact.whatsappNumber ?? "").trim(),
      whatsappUrl: nextContactUrl,
    },
  };
}
