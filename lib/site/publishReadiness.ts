import { BLOCK_REGISTRY } from "./registry";
import type {
  SiteBlockType,
  SiteContactBlock,
  SiteContentBlock,
  SiteDocumentV2,
  SiteFaqBlock,
  SiteGalleryBlock,
  SiteHeroBlock,
  SiteMediaRef,
  SiteOffersBlock,
  SitePilotContactChannel,
  SitePilotFlowId,
  SiteProofBlock,
} from "./schema";
import {
  SITE_ARCHETYPE_TEMPLATES,
  SITE_PILOT_TEMPLATES,
  SITE_TEMPLATES,
} from "./templates";
import { validateWhatsAppNumber } from "./whatsapp";

export type SitePublishIssueReason =
  | "sample"
  | "missing_required"
  | "hidden_required"
  | "missing_identity"
  | "missing_contact"
  | "invalid_contact";

export type SitePublishIssue = {
  blockId: string | null;
  blockType?: SiteBlockType;
  fieldPath: string;
  label: string;
  reason: SitePublishIssueReason;
  canUnhide?: boolean;
};

export type SiteEmailValidation = {
  valid: boolean;
  empty: boolean;
  normalized: string;
  error?: string;
};

export type ResolvedPilotBrand = {
  value: string;
  source: "page" | "brand" | "none";
  isSample: boolean;
};

export type ResolvedPilotContact = {
  channel: SitePilotContactChannel | "none";
  source: "page" | "brand" | "none";
  effectiveWhatsApp: string;
  validEmail: string;
  href: string | null;
  displayDestination: string;
  invalidWhatsApp: string | null;
  invalidEmail: string | null;
};

export type SitePublishReadiness = {
  scope: "pilot" | "classic";
  pilotFlow: SitePilotFlowId | null;
  ready: boolean;
  issues: SitePublishIssue[];
  hasSampleContent: boolean;
  hiddenRequiredBlockIds: string[];
  brand: ResolvedPilotBrand;
  contact: ResolvedPilotContact;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INVALID_EMAIL_ERROR = "Informe um e-mail válido (ex.: oi@seuestudio.com).";
const SAMPLE_IMAGE_PREFIX = "/site-modelos/";

const SAMPLE_EXPLICIT_PATTERNS: ReadonlyArray<RegExp> = [
  /\(exemplo\)/i,
  /exemplo fict[ií]cio/i,
  /troque por uma foto sua/i,
  /escreva aqui um relato/i,
  /rua,\s*n[uú]mero e bairro/i,
  /\bcrp\s*00\/00000\b/i,
  /\bcrp\s*06\/000000\b/i,
  /\bsolara\b/i,
  /\bcasa ip[eê]\b/i,
  /\boficina trama\b/i,
  /\bclara martins\b/i,
];

const SAMPLE_EMAIL_PATTERN =
  /^(?:exemplo@exemplo\.com|teste@exemplo\.com|contato@solara(?:\.[a-z]+)?|.*\(exemplo\).*)$/i;

const NEUTRAL_STRUCTURAL_TEXTS = new Set([
  "contexto",
  "o que eu fiz",
  "tela final",
  "galeria",
  "servicos",
  "ofertas",
  "contato",
  "vamos conversar sobre um projeto?",
  "vamos conversar?",
  "vamos criar?",
  "como funciona",
  "trabalhos recentes",
  "duvidas comuns",
  "duvidas",
  "depoimentos",
  "quem ja passou por aqui",
  "links",
  "sobre",
  "processo",
  "projetos",
  "apresentacao",
  "falar no whatsapp",
  "enviar e-mail",
  "entrar em contato",
  "saber mais",
  "conversar no whatsapp",
  "agendar atendimento",
  "consultar horarios",
]);

function normalizeTextForMatch(raw: string | undefined | null): string {
  return (raw ?? "")
    .replace(/_([^_]+)_/g, "$1")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

let cachedSampleCorpus: Set<string> | null = null;

function collectStrings(value: unknown, out: Set<string>) {
  if (typeof value === "string") {
    const norm = normalizeTextForMatch(value);
    if (norm.length >= 4 && !NEUTRAL_STRUCTURAL_TEXTS.has(norm)) {
      out.add(norm);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (
        key === "id" ||
        key === "type" ||
        key === "variant" ||
        key === "surface" ||
        key === "anchorId" ||
        key === "imageFit" ||
        key === "presentation" ||
        key === "accentBg" ||
        key === "sceneBg" ||
        key === "sceneText" ||
        key === "span" ||
        key === "decorativeEffect" ||
        key === "whatsappMessage" ||
        key === "ctaHref" ||
        key === "href" ||
        key === "ctaLabel" ||
        key === "label"
      ) {
        continue;
      }
      collectStrings(val, out);
    }
  }
}

function getSampleCorpus(): Set<string> {
  if (cachedSampleCorpus) return cachedSampleCorpus;
  const corpus = new Set<string>();
  for (const template of [
    ...SITE_PILOT_TEMPLATES,
    ...SITE_ARCHETYPE_TEMPLATES,
    ...SITE_TEMPLATES,
  ]) {
    collectStrings(template.blocks, corpus);
    if (template.projects) collectStrings(template.projects, corpus);
  }
  for (const type of Object.keys(BLOCK_REGISTRY) as SiteBlockType[]) {
    const sample = BLOCK_REGISTRY[type].createDefault({
      pageName: "",
      layoutMode: "page",
      niche: "custom",
    });
    collectStrings(sample.props, corpus);
  }
  cachedSampleCorpus = corpus;
  return corpus;
}

export function isSampleTextValue(raw?: string | null): boolean {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return false;
  if (SAMPLE_EXPLICIT_PATTERNS.some(pattern => pattern.test(trimmed))) {
    return true;
  }
  const normalized = normalizeTextForMatch(trimmed);
  if (!normalized || NEUTRAL_STRUCTURAL_TEXTS.has(normalized)) return false;
  return getSampleCorpus().has(normalized);
}

export function isSampleMediaRef(media?: SiteMediaRef | null): boolean {
  const url = (media?.url ?? "").trim();
  if (!url) return false;
  if (url.startsWith(SAMPLE_IMAGE_PREFIX)) return true;
  return Boolean(media?.alt?.trim() && isSampleTextValue(media.alt));
}

export function isPorDentroPilotDocument(doc?: Partial<SiteDocumentV2> | null): boolean {
  return doc?.pilot?.flow === "por_dentro_v1";
}

export function validateSiteEmail(raw?: string | null): SiteEmailValidation {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return { valid: false, empty: true, normalized: "" };
  }
  if (!EMAIL_PATTERN.test(trimmed) || /[\s<>"'`]/.test(trimmed)) {
    return {
      valid: false,
      empty: false,
      normalized: trimmed,
      error: INVALID_EMAIL_ERROR,
    };
  }
  return { valid: true, empty: false, normalized: trimmed };
}

export function isSampleEmailValue(raw?: string | null): boolean {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return false;
  return SAMPLE_EMAIL_PATTERN.test(trimmed);
}

export function formatWhatsAppDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (clean.length === 13 && clean.startsWith("55")) {
    return `+55 ${clean.slice(2, 4)} ${clean.slice(4, 9)}-${clean.slice(9)}`;
  }
  if (clean.length === 12 && clean.startsWith("55")) {
    return `+55 ${clean.slice(2, 4)} ${clean.slice(4, 8)}-${clean.slice(8)}`;
  }
  return clean ? `+${clean}` : "";
}

export function resolvePilotBrand(
  doc: Pick<SiteDocumentV2, "brandDisplayName">,
  brandName?: string | null,
): ResolvedPilotBrand {
  const pageBrand = doc.brandDisplayName?.trim() || "";
  const spaceBrand = (brandName ?? "").trim();
  const value = pageBrand || spaceBrand;
  const source: ResolvedPilotBrand["source"] = pageBrand ? "page" : spaceBrand ? "brand" : "none";
  const isSample = Boolean(
    value && SAMPLE_EXPLICIT_PATTERNS.some(pattern => pattern.test(value)),
  );
  return { value, source, isSample };
}

export function resolvePilotContact(
  doc: Pick<SiteDocumentV2, "contact" | "pilot">,
  brandWhatsApp?: string | null,
): ResolvedPilotContact {
  const rawPageWa = (doc.contact.whatsappNumber ?? "").trim();
  const rawPageWaUrl = (doc.contact.whatsappUrl ?? "").trim();
  const rawEmail = (doc.contact.email ?? "").trim();

  let invalidWhatsApp: string | null = null;
  let pageWaDigits = "";
  if (rawPageWa) {
    const check = validateWhatsAppNumber(rawPageWa);
    if (check.valid) pageWaDigits = check.digits;
    else invalidWhatsApp = check.error ?? "WhatsApp inválido.";
  } else if (rawPageWaUrl) {
    const check = validateWhatsAppNumber(rawPageWaUrl);
    if (check.valid) pageWaDigits = check.digits;
    else invalidWhatsApp = check.error ?? "WhatsApp inválido.";
  }

  const emailCheck = validateSiteEmail(rawEmail);
  const invalidEmail = !emailCheck.empty && !emailCheck.valid ? (emailCheck.error ?? INVALID_EMAIL_ERROR) : null;
  const validEmail = emailCheck.valid ? emailCheck.normalized : "";

  const brandCheck = validateWhatsAppNumber(brandWhatsApp);
  const brandWaDigits = brandCheck.valid ? brandCheck.digits : "";

  const preferred = doc.pilot?.contactChannel;

  if (preferred === "email") {
    if (validEmail && !invalidEmail) {
      return {
        channel: "email",
        source: "page",
        effectiveWhatsApp: "",
        validEmail,
        href: `mailto:${validEmail}`,
        displayDestination: `E-mail · ${validEmail}`,
        invalidWhatsApp,
        invalidEmail,
      };
    }
    return {
      channel: "none",
      source: "none",
      effectiveWhatsApp: "",
      validEmail,
      href: null,
      displayDestination: "Contato pendente",
      invalidWhatsApp,
      invalidEmail,
    };
  }

  if (preferred === "whatsapp") {
    if (pageWaDigits && !invalidWhatsApp) {
      return {
        channel: "whatsapp",
        source: "page",
        effectiveWhatsApp: pageWaDigits,
        validEmail,
        href: `https://wa.me/${pageWaDigits}`,
        displayDestination: `WhatsApp · ${formatWhatsAppDisplay(pageWaDigits)}`,
        invalidWhatsApp,
        invalidEmail,
      };
    }
    if (!rawPageWa && !rawPageWaUrl && brandWaDigits) {
      return {
        channel: "whatsapp",
        source: "brand",
        effectiveWhatsApp: brandWaDigits,
        validEmail,
        href: `https://wa.me/${brandWaDigits}`,
        displayDestination: `WhatsApp · ${formatWhatsAppDisplay(brandWaDigits)}`,
        invalidWhatsApp,
        invalidEmail,
      };
    }
    return {
      channel: "none",
      source: "none",
      effectiveWhatsApp: "",
      validEmail,
      href: null,
      displayDestination: "Contato pendente",
      invalidWhatsApp,
      invalidEmail,
    };
  }

  if (!invalidWhatsApp && pageWaDigits) {
    return {
      channel: "whatsapp",
      source: "page",
      effectiveWhatsApp: pageWaDigits,
      validEmail,
      href: `https://wa.me/${pageWaDigits}`,
      displayDestination: `WhatsApp · ${formatWhatsAppDisplay(pageWaDigits)}`,
      invalidWhatsApp,
      invalidEmail,
    };
  }

  if (!invalidWhatsApp && !rawPageWa && !rawPageWaUrl && brandWaDigits) {
    return {
      channel: "whatsapp",
      source: "brand",
      effectiveWhatsApp: brandWaDigits,
      validEmail,
      href: `https://wa.me/${brandWaDigits}`,
      displayDestination: `WhatsApp · ${formatWhatsAppDisplay(brandWaDigits)}`,
      invalidWhatsApp,
      invalidEmail,
    };
  }

  if (!invalidEmail && validEmail) {
    return {
      channel: "email",
      source: "page",
      effectiveWhatsApp: "",
      validEmail,
      href: `mailto:${validEmail}`,
      displayDestination: `E-mail · ${validEmail}`,
      invalidWhatsApp,
      invalidEmail,
    };
  }

  return {
    channel: "none",
    source: "none",
    effectiveWhatsApp: "",
    validEmail,
    href: null,
    displayDestination: "Contato pendente",
    invalidWhatsApp,
    invalidEmail,
  };
}

function collectHeroSamples(block: SiteHeroBlock, issues: SitePublishIssue[]) {
  const pushText = (fieldPath: string, label: string, value?: string) => {
    if (isSampleTextValue(value)) {
      issues.push({ blockId: block.id, blockType: "hero", fieldPath, label, reason: "sample" });
    }
  };
  const p = block.props;
  pushText("eyebrow", "Selo da capa com exemplo", p.eyebrow);
  pushText("brandLabel", "Nome da capa com exemplo", p.brandLabel);
  pushText("megaWord", "Palavra de destaque com exemplo", p.megaWord);
  pushText("credential", "Credencial da capa com exemplo", p.credential);
  pushText("title", "Título do caso com exemplo fictício", p.title);
  pushText("subtitle", "Subtítulo da capa com exemplo fictício", p.subtitle);
  if (isSampleMediaRef(p.image)) {
    issues.push({ blockId: block.id, blockType: "hero", fieldPath: "image", label: "Imagem de exemplo na capa", reason: "sample" });
  }
  if (p.floatingCard && p.floatingCard.enabled !== false) {
    if (isSampleTextValue(p.floatingCard.eyebrow) || isSampleTextValue(p.floatingCard.title) || isSampleMediaRef(p.floatingCard.image)) {
      issues.push({ blockId: block.id, blockType: "hero", fieldPath: "__heroToggles.floatingCard", label: "Cartão flutuante com exemplo", reason: "sample" });
    }
  }
  if (p.showStepBar !== false && p.steps?.some(step => isSampleTextValue(step))) {
    issues.push({ blockId: block.id, blockType: "hero", fieldPath: "__heroToggles.steps", label: "Barra de passos com exemplo", reason: "sample" });
  }
  if (p.trustBadge && p.trustBadge.enabled !== false) {
    if (isSampleTextValue(p.trustBadge.metric) || isSampleTextValue(p.trustBadge.label)) {
      issues.push({ blockId: block.id, blockType: "hero", fieldPath: "__heroToggles.trustBadge", label: "Selo de confiança com exemplo", reason: "sample" });
    }
  }
}

function collectContentSamples(block: SiteContentBlock, sectionLabel: string, issues: SitePublishIssue[]) {
  const pushText = (fieldPath: string, label: string, value?: string) => {
    if (isSampleTextValue(value)) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath, label, reason: "sample" });
    }
  };
  const p = block.props;
  pushText("eyebrow", `${sectionLabel}: selo com exemplo`, p.eyebrow);
  pushText("title", `${sectionLabel}: título com exemplo`, p.title);
  pushText("subtitle", `${sectionLabel}: subtítulo com exemplo`, p.subtitle);
  pushText("body", `${sectionLabel}: texto de exemplo fictício`, p.body);
  if (p.showWatermark !== false) {
    pushText("watermark", `${sectionLabel}: marca d'água de exemplo`, p.watermark);
  }
  if (isSampleMediaRef(p.image)) {
    issues.push({ blockId: block.id, blockType: "content", fieldPath: "image", label: `${sectionLabel}: imagem de exemplo`, reason: "sample" });
  }
  if (p.badges.some(badge => isSampleTextValue(badge))) {
    issues.push({ blockId: block.id, blockType: "content", fieldPath: "badges", label: `${sectionLabel}: selo de exemplo`, reason: "sample" });
  }
  if (p.trustBadge && p.trustBadge.enabled !== false) {
    if (isSampleTextValue(p.trustBadge.metric) || isSampleTextValue(p.trustBadge.label)) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: "__contentToggles.trustBadge", label: `${sectionLabel}: selo numérico com exemplo`, reason: "sample" });
    }
  }
  for (const [idx, item] of (p.collageImages ?? []).entries()) {
    if (isSampleMediaRef(item.image) || isSampleTextValue(item.caption)) {
      issues.push({
        blockId: block.id,
        blockType: "content",
        fieldPath: `collageImages.${item.id}`,
        label: `${sectionLabel}: foto ${idx + 1} da colagem com exemplo`,
        reason: "sample",
      });
    }
  }
  for (const [idx, step] of (p.steps ?? []).entries()) {
    const stepName = step.title.trim() || `Etapa ${idx + 1}`;
    if (isSampleTextValue(step.tag)) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: `steps.${step.id}.tag`, label: `${sectionLabel} · "${stepName}": etiqueta com exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(step.title)) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: `steps.${step.id}.title`, label: `${sectionLabel} · "${stepName}": título com exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(step.description)) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: `steps.${step.id}.description`, label: `${sectionLabel} · "${stepName}": descrição com exemplo`, reason: "sample" });
    }
    if (isSampleMediaRef(step.image)) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: `steps.${step.id}.image`, label: `${sectionLabel} · "${stepName}": imagem com exemplo`, reason: "sample" });
    }
  }
}

function collectOffersSamples(block: SiteOffersBlock, issues: SitePublishIssue[]) {
  const p = block.props;
  if (isSampleTextValue(p.eyebrow)) {
    issues.push({ blockId: block.id, blockType: "offers", fieldPath: "eyebrow", label: "Serviços: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(p.title)) {
    issues.push({ blockId: block.id, blockType: "offers", fieldPath: "title", label: "Serviços: título com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(p.subtitle)) {
    issues.push({ blockId: block.id, blockType: "offers", fieldPath: "subtitle", label: "Serviços: subtítulo com exemplo", reason: "sample" });
  }
  for (const [idx, item] of p.items.entries()) {
    const itemName = item.title.trim() || `Item ${idx + 1}`;
    if (isSampleTextValue(item.title)) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.title`, label: `Serviços · "${itemName}": título de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.badge)) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.badge`, label: `Serviços · "${itemName}": selo de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.description)) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.description`, label: `Serviços · "${itemName}": descrição de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.price)) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.price`, label: `Serviços · "${itemName}": valor de exemplo`, reason: "sample" });
    }
    if (item.tags?.some(tag => isSampleTextValue(tag))) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.tags`, label: `Serviços · "${itemName}": etiqueta de exemplo`, reason: "sample" });
    }
    if (isSampleMediaRef(item.image)) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.image`, label: `Serviços · "${itemName}": imagem de exemplo`, reason: "sample" });
    }
  }
}

function collectProofSamples(block: SiteProofBlock, issues: SitePublishIssue[]) {
  if (isSampleTextValue(block.props.eyebrow)) {
    issues.push({ blockId: block.id, blockType: "proof", fieldPath: "eyebrow", label: "Depoimentos: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.title)) {
    issues.push({ blockId: block.id, blockType: "proof", fieldPath: "title", label: "Depoimentos: título com exemplo", reason: "sample" });
  }
  for (const [idx, item] of block.props.items.entries()) {
    const labelPrefix = `Depoimento ${idx + 1}`;
    if (isSampleTextValue(item.quote)) {
      issues.push({ blockId: block.id, blockType: "proof", fieldPath: `items.${item.id}.quote`, label: `${labelPrefix}: texto de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.author)) {
      issues.push({ blockId: block.id, blockType: "proof", fieldPath: `items.${item.id}.author`, label: `${labelPrefix}: autor de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.credential)) {
      issues.push({ blockId: block.id, blockType: "proof", fieldPath: `items.${item.id}.credential`, label: `${labelPrefix}: detalhe de exemplo`, reason: "sample" });
    }
  }
}

function collectGallerySamples(block: SiteGalleryBlock, issues: SitePublishIssue[]) {
  if (isSampleTextValue(block.props.eyebrow)) {
    issues.push({ blockId: block.id, blockType: "gallery", fieldPath: "eyebrow", label: "Tela final: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.title)) {
    issues.push({ blockId: block.id, blockType: "gallery", fieldPath: "title", label: "Tela final: título com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.subtitle)) {
    issues.push({ blockId: block.id, blockType: "gallery", fieldPath: "subtitle", label: "Tela final: subtítulo com exemplo", reason: "sample" });
  }
  if (block.variant === "showcase_rail") return;
  for (const [idx, item] of block.props.items.entries()) {
    const prefix = block.props.items.length === 1 ? "Tela final" : `Imagem ${idx + 1}`;
    if (isSampleMediaRef(item.image)) {
      issues.push({ blockId: block.id, blockType: "gallery", fieldPath: `items.${item.id}.image`, label: `${prefix}: imagem de exemplo do modelo`, reason: "sample" });
    }
    if (isSampleMediaRef(item.pairAfterImage)) {
      issues.push({ blockId: block.id, blockType: "gallery", fieldPath: `items.${item.id}.pairAfterImage`, label: `${prefix}: segunda imagem de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.caption)) {
      issues.push({ blockId: block.id, blockType: "gallery", fieldPath: `items.${item.id}.caption`, label: `${prefix}: legenda de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.beforeLabel) || isSampleTextValue(item.afterLabel) || isSampleTextValue(item.pairLabel)) {
      issues.push({ blockId: block.id, blockType: "gallery", fieldPath: `items.${item.id}.pairLabel`, label: `${prefix}: rótulo de exemplo`, reason: "sample" });
    }
  }
}

function collectFaqSamples(block: SiteFaqBlock, issues: SitePublishIssue[]) {
  if (isSampleTextValue(block.props.eyebrow)) {
    issues.push({ blockId: block.id, blockType: "faq", fieldPath: "eyebrow", label: "Dúvidas: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.title)) {
    issues.push({ blockId: block.id, blockType: "faq", fieldPath: "title", label: "Dúvidas: título com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.intro)) {
    issues.push({ blockId: block.id, blockType: "faq", fieldPath: "intro", label: "Dúvidas: introdução com exemplo", reason: "sample" });
  }
  for (const [idx, item] of block.props.items.entries()) {
    if (isSampleTextValue(item.question)) {
      issues.push({ blockId: block.id, blockType: "faq", fieldPath: `items.${item.id}.question`, label: `Pergunta ${idx + 1}: texto de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.answer)) {
      issues.push({ blockId: block.id, blockType: "faq", fieldPath: `items.${item.id}.answer`, label: `Resposta ${idx + 1}: texto de exemplo`, reason: "sample" });
    }
  }
}

function collectContactSamples(block: SiteContactBlock, issues: SitePublishIssue[]) {
  if (isSampleTextValue(block.props.eyebrow)) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "eyebrow", label: "Contato: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.title)) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "title", label: "Contato: título com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.description)) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "description", label: "Contato: descrição com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.address)) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "address", label: "Contato: endereço de exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.hours)) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "hours", label: "Contato: horário de exemplo", reason: "sample" });
  }
}

function contentBlockHasFilledContent(block: SiteContentBlock): boolean {
  if (block.props.body.trim()) return true;
  if (block.props.steps?.some(step => step.title.trim() || step.description.trim())) return true;
  if (block.props.collageImages?.some(item => item.image.url)) return true;
  return false;
}

export function auditSitePublishReadiness(
  doc: SiteDocumentV2,
  options: { brandName?: string | null; brandWhatsApp?: string | null } = {},
): SitePublishReadiness {
  const brand = resolvePilotBrand(doc, options.brandName);
  const contact = resolvePilotContact(doc, options.brandWhatsApp);

  if (!isPorDentroPilotDocument(doc)) {
    return {
      scope: "classic",
      pilotFlow: null,
      ready: true,
      issues: [],
      hasSampleContent: false,
      hiddenRequiredBlockIds: [],
      brand,
      contact,
    };
  }

  const issues: SitePublishIssue[] = [];

  if (!brand.value) {
    issues.push({
      blockId: null,
      fieldPath: "brandDisplayName",
      label: "Informe o nome da marca no espaço ou neste site.",
      reason: "missing_identity",
    });
  } else if (brand.isSample) {
    issues.push({
      blockId: null,
      fieldPath: "brandDisplayName",
      label: "Substitua o nome de marca demonstrativo.",
      reason: "sample",
    });
  }

  if (contact.invalidWhatsApp) {
    issues.push({
      blockId: null,
      fieldPath: "contact.whatsappNumber",
      label: contact.invalidWhatsApp,
      reason: "invalid_contact",
    });
  }
  if (contact.invalidEmail) {
    issues.push({
      blockId: null,
      fieldPath: "contact.email",
      label: contact.invalidEmail,
      reason: "invalid_contact",
    });
  }
  if (isSampleEmailValue(doc.contact.email)) {
    issues.push({
      blockId: null,
      fieldPath: "contact.email",
      label: "Substitua o e-mail de demonstração por um canal real.",
      reason: "sample",
    });
  }
  if (!contact.invalidWhatsApp && !contact.invalidEmail && contact.channel === "none") {
    issues.push({
      blockId: null,
      fieldPath: "contact.channel",
      label: "Configure um canal de contato ativo (WhatsApp ou e-mail).",
      reason: "missing_contact",
    });
  }

  const heroes = doc.blocks.filter((b): b is SiteHeroBlock => b.type === "hero");
  const visibleHero = heroes.find(b => !b.hidden);
  const hiddenHero = heroes.find(b => b.hidden);
  if (!visibleHero) {
    if (hiddenHero) {
      issues.push({
        blockId: hiddenHero.id,
        blockType: "hero",
        fieldPath: "hidden",
        label: "Capa (Título do caso) está oculta.",
        reason: "hidden_required",
        canUnhide: true,
      });
    } else {
      issues.push({
        blockId: null,
        blockType: "hero",
        fieldPath: "title",
        label: "Adicione a capa com o título do caso.",
        reason: "missing_required",
      });
    }
  } else if (!visibleHero.props.title.trim()) {
    issues.push({
      blockId: visibleHero.id,
      blockType: "hero",
      fieldPath: "title",
      label: "Preencha o título do caso na capa.",
      reason: "missing_required",
    });
  }

  const contents = doc.blocks.filter((b): b is SiteContentBlock => b.type === "content");
  const contextBlock = contents.find(b => b.id === "contexto") ?? contents[0];
  if (!contextBlock) {
    issues.push({
      blockId: null,
      blockType: "content",
      fieldPath: "body",
      label: "Adicione o bloco de Contexto do caso.",
      reason: "missing_required",
    });
  } else if (contextBlock.hidden) {
    issues.push({
      blockId: contextBlock.id,
      blockType: "content",
      fieldPath: "hidden",
      label: "Contexto oculto.",
      reason: "hidden_required",
      canUnhide: true,
    });
  } else if (!contentBlockHasFilledContent(contextBlock)) {
    issues.push({
      blockId: contextBlock.id,
      blockType: "content",
      fieldPath: "body",
      label: "Preencha o Contexto do caso.",
      reason: "missing_required",
    });
  }

  const contributionBlock =
    contents.find(b => b.id === "contribuicao") ??
    contents.find(b => b.id !== contextBlock?.id);
  if (!contributionBlock) {
    issues.push({
      blockId: null,
      blockType: "content",
      fieldPath: "body",
      label: "Adicione o bloco de Contribuição (O que eu fiz).",
      reason: "missing_required",
    });
  } else if (contributionBlock.hidden) {
    issues.push({
      blockId: contributionBlock.id,
      blockType: "content",
      fieldPath: "hidden",
      label: "Contribuição (O que eu fiz) oculta.",
      reason: "hidden_required",
      canUnhide: true,
    });
  } else if (!contentBlockHasFilledContent(contributionBlock)) {
    issues.push({
      blockId: contributionBlock.id,
      blockType: "content",
      fieldPath: "body",
      label: "Preencha o que você fez no caso.",
      reason: "missing_required",
    });
  }

  const galleries = doc.blocks.filter((b): b is SiteGalleryBlock => b.type === "gallery");
  const galleryBlock = galleries.find(b => b.id === "galeria") ?? galleries[0];
  if (!galleryBlock) {
    issues.push({
      blockId: null,
      blockType: "gallery",
      fieldPath: "items",
      label: "Adicione o bloco da Tela final (Galeria).",
      reason: "missing_required",
    });
  } else if (galleryBlock.hidden) {
    issues.push({
      blockId: galleryBlock.id,
      blockType: "gallery",
      fieldPath: "hidden",
      label: "Tela final (Galeria) oculta.",
      reason: "hidden_required",
      canUnhide: true,
    });
  } else if (galleryBlock.variant === "showcase_rail") {
    const hasProjectImage = Boolean(doc.projects?.some(p => Boolean(p.image?.url)));
    if (!hasProjectImage) {
      issues.push({
        blockId: galleryBlock.id,
        blockType: "gallery",
        fieldPath: "__projects",
        label: "Escolha a imagem da Tela final na Biblioteca.",
        reason: "missing_required",
      });
    }
  } else if (!galleryBlock.props.items.some(item => Boolean(item.image.url))) {
    issues.push({
      blockId: galleryBlock.id,
      blockType: "gallery",
      fieldPath: "items",
      label: "Escolha a imagem da Tela final na Biblioteca.",
      reason: "missing_required",
    });
  }

  for (const block of doc.blocks) {
    if (block.hidden || block.type === "studio_feed") continue;
    switch (block.type) {
      case "hero":
        collectHeroSamples(block, issues);
        break;
      case "content": {
        const sectionLabel =
          block.id === contextBlock?.id
            ? "Contexto"
            : block.id === contributionBlock?.id
              ? "O que eu fiz"
              : block.props.title.trim() || "Conteúdo";
        collectContentSamples(block, sectionLabel, issues);
        break;
      }
      case "offers":
        collectOffersSamples(block, issues);
        break;
      case "proof":
        collectProofSamples(block, issues);
        break;
      case "gallery":
        collectGallerySamples(block, issues);
        break;
      case "faq":
        collectFaqSamples(block, issues);
        break;
      case "contact":
        collectContactSamples(block, issues);
        break;
    }
  }

  const usesProjectCollection = doc.blocks.some(
    block =>
      !block.hidden &&
      ((block.type === "hero" && block.variant === "editorial_fan") ||
        (block.type === "gallery" && block.variant === "showcase_rail")),
  );
  if (usesProjectCollection && doc.projects?.length) {
    const targetBlock =
      doc.blocks.find(b => !b.hidden && b.type === "gallery" && b.variant === "showcase_rail") ??
      visibleHero;
    const targetBlockId = targetBlock?.id ?? null;
    const targetBlockType: SiteBlockType | undefined = targetBlock?.type;
    for (const [idx, project] of doc.projects.entries()) {
      const projName = project.title.trim() || `Projeto ${idx + 1}`;
      if (isSampleTextValue(project.title)) {
        issues.push({
          blockId: targetBlockId,
          blockType: targetBlockType,
          fieldPath: `projects.${project.id}.title`,
          label: `Projeto "${projName}": título de exemplo`,
          reason: "sample",
        });
      }
      if (isSampleTextValue(project.category)) {
        issues.push({
          blockId: targetBlockId,
          blockType: targetBlockType,
          fieldPath: `projects.${project.id}.category`,
          label: `Projeto "${projName}": categoria de exemplo`,
          reason: "sample",
        });
      }
      if (isSampleTextValue(project.description)) {
        issues.push({
          blockId: targetBlockId,
          blockType: targetBlockType,
          fieldPath: `projects.${project.id}.description`,
          label: `Projeto "${projName}": texto de exemplo`,
          reason: "sample",
        });
      }
      if (isSampleMediaRef(project.image)) {
        issues.push({
          blockId: targetBlockId,
          blockType: targetBlockType,
          fieldPath: `projects.${project.id}.image`,
          label: `Projeto "${projName}": imagem de exemplo`,
          reason: "sample",
        });
      }
    }
  }

  const hiddenRequiredBlockIds = [
    ...new Set(
      issues
        .filter((issue): issue is SitePublishIssue & { blockId: string } =>
          issue.reason === "hidden_required" && Boolean(issue.blockId),
        )
        .map(issue => issue.blockId),
    ),
  ];

  return {
    scope: "pilot",
    pilotFlow: doc.pilot?.flow ?? "por_dentro_v1",
    ready: issues.length === 0,
    issues,
    hasSampleContent: issues.some(issue => issue.reason === "sample"),
    hiddenRequiredBlockIds,
    brand,
    contact,
  };
}
