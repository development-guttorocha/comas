import { plainSiteText } from "./model";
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
import { isContactOptedOut } from "./contactOptOut";
import {
  blocksWithSampleContent,
  POR_DENTRO_TEMPLATE,
  SITE_ARCHETYPE_TEMPLATES,
  SITE_TEMPLATES,
} from "./templates";
import {
  auditSiteDocumentWhatsApp,
  isWhatsAppUrl,
  resolveEffectiveWhatsAppNumber,
  validateWhatsAppNumber,
} from "./whatsapp";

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
  /endere[cç]o de exemplo/i,
  /\best[uú]dio forma\b/i,
  /\bnome da cliente\b/i,
  /\bnome de quem participou\b/i,
  /\bnome de quem deu o relato\b/i,
  /\bcrp\s*00\/00000\b/i,
  /\bcrp\s*06\/000000\b/i,
  /\bsolara\b/i,
  /\bcasa ip[eê]\b/i,
  /\boficina trama\b/i,
  /\bclara martins\b/i,
];

const SAMPLE_EMAIL_PATTERN =
  /^(?:exemplo@exemplo\.com|teste@exemplo\.com|contato@solara(?:\.[a-z]+)?|.*\(exemplo\).*)$/i;

const PLACEHOLDER_BRAND_NAMES = new Set(["sua marca", "nome da marca"]);

/** Marcador inequívoco de conteúdo do modelo: "(exemplo)", marcas e nomes de demonstração. */
export function hasExplicitSampleMarker(raw: string): boolean {
  return SAMPLE_EXPLICIT_PATTERNS.some(pattern => pattern.test(raw));
}

function normalizeTextForMatch(raw: string | undefined | null): string {
  return (raw ?? "")
    .replace(/_([^_]+)_/g, "$1")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NEUTRAL_STRUCTURAL_TEXTS = new Set(
  [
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
  ].map(item => normalizeTextForMatch(item)),
);

const NUMBER_WORDS_PT = new Set([
  "zero",
  "um",
  "uma",
  "dois",
  "duas",
  "tres",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
  "dez",
  "onze",
  "doze",
  "treze",
  "quatorze",
  "catorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
  "vinte",
  "trinta",
  "quarenta",
  "cinquenta",
  "sessenta",
  "setenta",
  "oitenta",
  "noventa",
  "cem",
  "cento",
  "duzia",
  "meia",
]);

const PT_STOP_WORDS = new Set([
  "com",
  "por",
  "sem",
  "que",
  "para",
  "uma",
  "uns",
  "umas",
  "dos",
  "das",
  "nos",
  "nas",
  "pelo",
  "pela",
  "pelos",
  "pelas",
  "nem",
  "mas",
  "seu",
  "sua",
  "seus",
  "suas",
]);

function normalizeNumbersForMatch(raw: string | undefined | null): string {
  const norm = normalizeTextForMatch(raw);
  if (!norm) return "";
  return norm
    .split(" ")
    .map(token => (NUMBER_WORDS_PT.has(token) || /^\d+$/.test(token) ? "#" : token))
    .join(" ");
}

function extractContentTokens(norm: string): Set<string> {
  const out = new Set<string>();
  for (const token of norm.split(" ")) {
    if (!token || PT_STOP_WORDS.has(token)) continue;
    if (token === "#" || token.length >= 3 || /\d/.test(token)) {
      out.add(token);
    }
  }
  return out;
}

const SKIPPED_CORPUS_KEYS = new Set([
  "id",
  "type",
  "variant",
  "surface",
  "anchorId",
  "imageFit",
  "presentation",
  "accentBg",
  "sceneBg",
  "sceneText",
  "span",
  "decorativeEffect",
  "whatsappMessage",
  "ctaHref",
  "href",
  "ctaLabel",
  "label",
  "url",
  "year",
  "projectId",
  "mode",
  "pinnedPostIds",
]);

type SampleBucket = {
  longSamples: Set<string>;
  shortSamples: Set<string>;
};

type PorDentroSamplePhrase = {
  text: string;
  tokens: Set<string>;
};

export type SampleCheckContext = {
  blockType?: SiteBlockType | "projects";
  field?: string;
  corroboratedSample?: boolean;
};

let cachedPorDentroPhrases: PorDentroSamplePhrase[] | null = null;
let cachedScopedCorpus: Map<string, SampleBucket> | null = null;

function collectPorDentroStrings(value: unknown, out: string[]) {
  if (typeof value === "string") {
    const norm = normalizeTextForMatch(value);
    if (norm.length >= 4 && !NEUTRAL_STRUCTURAL_TEXTS.has(norm)) {
      out.push(value);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectPorDentroStrings(item, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SKIPPED_CORPUS_KEYS.has(key)) continue;
      collectPorDentroStrings(val, out);
    }
  }
}

function getPorDentroSamplePhrases(): PorDentroSamplePhrase[] {
  if (cachedPorDentroPhrases) return cachedPorDentroPhrases;
  const rawStrings: string[] = [];
  for (const block of POR_DENTRO_TEMPLATE.blocks) {
    collectPorDentroStrings(block.props, rawStrings);
  }
  const seen = new Set<string>();
  const out: PorDentroSamplePhrase[] = [];
  for (const str of rawStrings) {
    const numNorm = normalizeNumbersForMatch(str);
    if (!numNorm || seen.has(numNorm)) continue;
    seen.add(numNorm);
    out.push({ text: numNorm, tokens: extractContentTokens(numNorm) });
  }
  cachedPorDentroPhrases = out;
  return out;
}

function addScopedSample(
  corpus: Map<string, SampleBucket>,
  blockType: SiteBlockType | "projects",
  fieldKey: string,
  rawValue: string,
) {
  const norm = normalizeTextForMatch(rawValue);
  if (norm.length < 4 || NEUTRAL_STRUCTURAL_TEXTS.has(norm)) return;
  const scopeKey = `${blockType}.${fieldKey}`;
  let bucket = corpus.get(scopeKey);
  if (!bucket) {
    bucket = { longSamples: new Set(), shortSamples: new Set() };
    corpus.set(scopeKey, bucket);
  }
  const wordCount = norm.split(" ").filter(Boolean).length;
  if (wordCount >= 4) {
    bucket.longSamples.add(norm);
  } else {
    bucket.shortSamples.add(norm);
  }
}

function collectScopedStrings(
  value: unknown,
  blockType: SiteBlockType | "projects",
  fieldPath: string,
  corpus: Map<string, SampleBucket>,
) {
  if (typeof value === "string") {
    if (fieldPath) addScopedSample(corpus, blockType, fieldPath, value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectScopedStrings(item, blockType, fieldPath, corpus);
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SKIPPED_CORPUS_KEYS.has(key)) continue;
      const nextPath = fieldPath ? `${fieldPath}.${key}` : key;
      collectScopedStrings(val, blockType, nextPath, corpus);
    }
  }
}

function getScopedSampleCorpus(): Map<string, SampleBucket> {
  if (cachedScopedCorpus) return cachedScopedCorpus;
  const corpus = new Map<string, SampleBucket>();
  for (const template of [...SITE_ARCHETYPE_TEMPLATES, ...SITE_TEMPLATES]) {
    for (const block of template.blocks) {
      collectScopedStrings(block.props, block.type, "", corpus);
    }
    if (template.projects) {
      collectScopedStrings(template.projects, "projects", "", corpus);
    }
  }
  for (const type of Object.keys(BLOCK_REGISTRY) as SiteBlockType[]) {
    const sample = BLOCK_REGISTRY[type].createDefault({
      pageName: "",
      layoutMode: "page",
      niche: "custom",
    });
    collectScopedStrings(sample.props, type, "", corpus);
  }
  cachedScopedCorpus = corpus;
  return corpus;
}

function matchesPorDentroSamplePhrase(raw: string): boolean {
  const normalized = normalizeTextForMatch(raw);
  const numNorm = normalizeNumbersForMatch(raw);
  if (!numNorm || NEUTRAL_STRUCTURAL_TEXTS.has(normalized)) return false;

  const userTokens = extractContentTokens(numNorm);
  for (const { text: sample, tokens: sampleTokens } of getPorDentroSamplePhrases()) {
    if (numNorm === sample) return true;
    if (` ${numNorm} `.includes(` ${sample} `)) return true;

    if (sampleTokens.size >= 3 && userTokens.size >= 3) {
      let inter = 0;
      for (const token of sampleTokens) {
        if (userTokens.has(token)) inter += 1;
      }
      const union = sampleTokens.size + userTokens.size - inter;
      if (sampleTokens.size >= 4 && union > 0 && inter / union >= 0.75) {
        return true;
      }
      if (sampleTokens.size === 3 && inter === 3 && union <= 4) {
        return true;
      }
    }
  }
  return false;
}

export function isSampleTextValue(raw?: string | null, context?: SampleCheckContext): boolean {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return false;
  if (SAMPLE_EXPLICIT_PATTERNS.some(pattern => pattern.test(trimmed))) {
    return true;
  }
  const normalized = normalizeTextForMatch(trimmed);
  if (!normalized || NEUTRAL_STRUCTURAL_TEXTS.has(normalized)) return false;
  if (matchesPorDentroSamplePhrase(trimmed)) return true;

  if (context?.blockType && context.field) {
    const bucket = getScopedSampleCorpus().get(`${context.blockType}.${context.field}`);
    if (bucket) {
      if (bucket.longSamples.has(normalized)) return true;
      for (const phrase of bucket.longSamples) {
        if (phrase.split(" ").length >= 5 && ` ${normalized} `.includes(` ${phrase} `)) {
          return true;
        }
      }
      if (context.corroboratedSample && bucket.shortSamples.has(normalized)) {
        return true;
      }
    }
  }

  return false;
}

export function isSampleMediaRef(
  media?: SiteMediaRef | null,
  context?: { blockType?: SiteBlockType | "projects"; field?: string },
): boolean {
  const url = (media?.url ?? "").trim();
  if (!url) return false;
  if (url.startsWith(SAMPLE_IMAGE_PREFIX)) return true;
  return Boolean(
    media?.alt?.trim() &&
      isSampleTextValue(media.alt, {
        blockType: context?.blockType,
        field: context?.field ?? "image.alt",
        corroboratedSample: url.startsWith(SAMPLE_IMAGE_PREFIX),
      }),
  );
}

export function isPlaceholderBrandName(raw?: string | null): boolean {
  const normalized = normalizeTextForMatch(raw);
  return Boolean(normalized && PLACEHOLDER_BRAND_NAMES.has(normalized));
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

/** Destino de uma oferta sem link próprio: o e-mail da página, se for válido e não for de exemplo. */
export function offerEmailHref(email?: string | null): string | null {
  const check = validateSiteEmail(email);
  return check.valid && !isSampleEmailValue(check.normalized) ? `mailto:${check.normalized}` : null;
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
  if (pageBrand) {
    const isSample =
      SAMPLE_EXPLICIT_PATTERNS.some(pattern => pattern.test(pageBrand)) ||
      isPlaceholderBrandName(pageBrand);
    return { value: pageBrand, source: "page", isSample };
  }
  if (spaceBrand && !isPlaceholderBrandName(spaceBrand)) {
    const isSample = SAMPLE_EXPLICIT_PATTERNS.some(pattern => pattern.test(spaceBrand));
    return { value: spaceBrand, source: "brand", isSample };
  }
  return { value: "", source: "none", isSample: false };
}

export function resolvePilotContact(
  doc: Pick<SiteDocumentV2, "contact" | "pilot" | "publishWithoutContact">,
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

  if (doc.publishWithoutContact || preferred === "none") {
    return {
      channel: "none",
      source: "none",
      effectiveWhatsApp: "",
      validEmail,
      href: null,
      displayDestination: "Sem botões de contato",
      invalidWhatsApp,
      invalidEmail,
    };
  }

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
  const p = block.props;
  const blockCorroborated =
    isSampleTextValue(p.title, { blockType: "hero", field: "title" }) ||
    isSampleTextValue(p.subtitle, { blockType: "hero", field: "subtitle" }) ||
    isSampleTextValue(p.credential, { blockType: "hero", field: "credential" }) ||
    isSampleMediaRef(p.image, { blockType: "hero", field: "image.alt" });
  const pushText = (fieldPath: string, field: string, label: string, value?: string) => {
    if (isSampleTextValue(value, { blockType: "hero", field, corroboratedSample: blockCorroborated })) {
      issues.push({ blockId: block.id, blockType: "hero", fieldPath, label, reason: "sample" });
    }
  };
  pushText("eyebrow", "eyebrow", "Selo da capa com exemplo", p.eyebrow);
  pushText("brandLabel", "brandLabel", "Nome da capa com exemplo", p.brandLabel);
  pushText("megaWord", "megaWord", "Palavra de destaque com exemplo", p.megaWord);
  pushText("credential", "credential", "Credencial da capa com exemplo", p.credential);
  pushText("title", "title", "Título do caso com exemplo fictício", p.title);
  pushText("subtitle", "subtitle", "Subtítulo da capa com exemplo fictício", p.subtitle);
  if (isSampleMediaRef(p.image, { blockType: "hero", field: "image.alt" })) {
    issues.push({ blockId: block.id, blockType: "hero", fieldPath: "image", label: "Imagem de exemplo na capa", reason: "sample" });
  }
  if (p.floatingCard && p.floatingCard.enabled !== false) {
    const fcCorroborated =
      blockCorroborated ||
      isSampleMediaRef(p.floatingCard.image, { blockType: "hero", field: "floatingCard.image.alt" }) ||
      isSampleTextValue(p.floatingCard.title, { blockType: "hero", field: "floatingCard.title" });
    if (
      isSampleTextValue(p.floatingCard.eyebrow, {
        blockType: "hero",
        field: "floatingCard.eyebrow",
        corroboratedSample: fcCorroborated,
      }) ||
      isSampleTextValue(p.floatingCard.title, {
        blockType: "hero",
        field: "floatingCard.title",
        corroboratedSample: fcCorroborated,
      }) ||
      isSampleMediaRef(p.floatingCard.image, { blockType: "hero", field: "floatingCard.image.alt" })
    ) {
      issues.push({ blockId: block.id, blockType: "hero", fieldPath: "__heroToggles.floatingCard", label: "Cartão flutuante com exemplo", reason: "sample" });
    }
  }
  if (
    p.showStepBar !== false &&
    p.steps?.some(step =>
      isSampleTextValue(step, { blockType: "hero", field: "steps", corroboratedSample: blockCorroborated }),
    )
  ) {
    issues.push({ blockId: block.id, blockType: "hero", fieldPath: "__heroToggles.steps", label: "Barra de passos com exemplo", reason: "sample" });
  }
  if (p.trustBadge && p.trustBadge.enabled !== false) {
    const tbCorroborated =
      blockCorroborated ||
      isSampleTextValue(p.trustBadge.label, { blockType: "hero", field: "trustBadge.label" }) ||
      isSampleTextValue(p.trustBadge.metric, { blockType: "hero", field: "trustBadge.metric" });
    if (
      isSampleTextValue(p.trustBadge.metric, {
        blockType: "hero",
        field: "trustBadge.metric",
        corroboratedSample: tbCorroborated,
      }) ||
      isSampleTextValue(p.trustBadge.label, {
        blockType: "hero",
        field: "trustBadge.label",
        corroboratedSample: tbCorroborated,
      })
    ) {
      issues.push({ blockId: block.id, blockType: "hero", fieldPath: "__heroToggles.trustBadge", label: "Selo de confiança com exemplo", reason: "sample" });
    }
  }
}

function collectContentSamples(block: SiteContentBlock, sectionLabel: string, issues: SitePublishIssue[]) {
  const p = block.props;
  const blockCorroborated =
    isSampleTextValue(p.title, { blockType: "content", field: "title" }) ||
    isSampleTextValue(p.subtitle, { blockType: "content", field: "subtitle" }) ||
    isSampleTextValue(p.body, { blockType: "content", field: "body" }) ||
    isSampleMediaRef(p.image, { blockType: "content", field: "image.alt" });
  const pushText = (fieldPath: string, field: string, label: string, value?: string) => {
    if (isSampleTextValue(value, { blockType: "content", field, corroboratedSample: blockCorroborated })) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath, label, reason: "sample" });
    }
  };
  pushText("eyebrow", "eyebrow", `${sectionLabel}: selo com exemplo`, p.eyebrow);
  pushText("title", "title", `${sectionLabel}: título com exemplo`, p.title);
  pushText("subtitle", "subtitle", `${sectionLabel}: subtítulo com exemplo`, p.subtitle);
  pushText("body", "body", `${sectionLabel}: texto de exemplo fictício`, p.body);
  if (p.showWatermark !== false) {
    pushText("watermark", "watermark", `${sectionLabel}: marca d'água de exemplo`, p.watermark);
  }
  if (isSampleMediaRef(p.image, { blockType: "content", field: "image.alt" })) {
    issues.push({ blockId: block.id, blockType: "content", fieldPath: "image", label: `${sectionLabel}: imagem de exemplo`, reason: "sample" });
  }
  if (
    p.badges.some(badge =>
      isSampleTextValue(badge, { blockType: "content", field: "badges", corroboratedSample: blockCorroborated }),
    )
  ) {
    issues.push({ blockId: block.id, blockType: "content", fieldPath: "badges", label: `${sectionLabel}: selo de exemplo`, reason: "sample" });
  }
  if (p.trustBadge && p.trustBadge.enabled !== false) {
    const tbCorroborated =
      blockCorroborated ||
      isSampleTextValue(p.trustBadge.label, { blockType: "content", field: "trustBadge.label" }) ||
      isSampleTextValue(p.trustBadge.metric, { blockType: "content", field: "trustBadge.metric" });
    if (
      isSampleTextValue(p.trustBadge.metric, {
        blockType: "content",
        field: "trustBadge.metric",
        corroboratedSample: tbCorroborated,
      }) ||
      isSampleTextValue(p.trustBadge.label, {
        blockType: "content",
        field: "trustBadge.label",
        corroboratedSample: tbCorroborated,
      })
    ) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: "__contentToggles.trustBadge", label: `${sectionLabel}: selo numérico com exemplo`, reason: "sample" });
    }
  }
  for (const [idx, item] of (p.collageImages ?? []).entries()) {
    const itemCorroborated =
      blockCorroborated ||
      isSampleMediaRef(item.image, { blockType: "content", field: "collageImages.image.alt" });
    if (
      isSampleMediaRef(item.image, { blockType: "content", field: "collageImages.image.alt" }) ||
      isSampleTextValue(item.caption, {
        blockType: "content",
        field: "collageImages.caption",
        corroboratedSample: itemCorroborated,
      })
    ) {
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
    const stepCorroborated =
      isSampleTextValue(step.title, { blockType: "content", field: "steps.title" }) ||
      isSampleTextValue(step.description, { blockType: "content", field: "steps.description" }) ||
      isSampleMediaRef(step.image, { blockType: "content", field: "steps.image.alt" });
    if (isSampleTextValue(step.tag, { blockType: "content", field: "steps.tag", corroboratedSample: stepCorroborated })) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: `steps.${step.id}.tag`, label: `${sectionLabel} · "${stepName}": etiqueta com exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(step.title, { blockType: "content", field: "steps.title", corroboratedSample: stepCorroborated })) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: `steps.${step.id}.title`, label: `${sectionLabel} · "${stepName}": título com exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(step.description, { blockType: "content", field: "steps.description", corroboratedSample: stepCorroborated })) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: `steps.${step.id}.description`, label: `${sectionLabel} · "${stepName}": descrição com exemplo`, reason: "sample" });
    }
    if (isSampleMediaRef(step.image, { blockType: "content", field: "steps.image.alt" })) {
      issues.push({ blockId: block.id, blockType: "content", fieldPath: `steps.${step.id}.image`, label: `${sectionLabel} · "${stepName}": imagem com exemplo`, reason: "sample" });
    }
  }
}

function collectOffersSamples(block: SiteOffersBlock, issues: SitePublishIssue[]) {
  const p = block.props;
  const blockCorroborated =
    isSampleTextValue(p.subtitle, { blockType: "offers", field: "subtitle" }) ||
    isSampleTextValue(p.title, { blockType: "offers", field: "title" });
  if (isSampleTextValue(p.eyebrow, { blockType: "offers", field: "eyebrow", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "offers", fieldPath: "eyebrow", label: "Serviços: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(p.title, { blockType: "offers", field: "title", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "offers", fieldPath: "title", label: "Serviços: título com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(p.subtitle, { blockType: "offers", field: "subtitle", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "offers", fieldPath: "subtitle", label: "Serviços: subtítulo com exemplo", reason: "sample" });
  }
  for (const [idx, item] of p.items.entries()) {
    const itemName = item.title.trim() || `Item ${idx + 1}`;
    const itemCorroborated =
      isSampleTextValue(item.title, { blockType: "offers", field: "items.title" }) ||
      isSampleTextValue(item.description, { blockType: "offers", field: "items.description" }) ||
      isSampleMediaRef(item.image, { blockType: "offers", field: "items.image.alt" });
    if (isSampleTextValue(item.title, { blockType: "offers", field: "items.title", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.title`, label: `Serviços · "${itemName}": título de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.badge, { blockType: "offers", field: "items.badge", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.badge`, label: `Serviços · "${itemName}": selo de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.description, { blockType: "offers", field: "items.description", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.description`, label: `Serviços · "${itemName}": descrição de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.price, { blockType: "offers", field: "items.price", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.price`, label: `Serviços · "${itemName}": valor de exemplo`, reason: "sample" });
    }
    if (item.tags?.some(tag => isSampleTextValue(tag, { blockType: "offers", field: "items.tags", corroboratedSample: itemCorroborated }))) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.tags`, label: `Serviços · "${itemName}": etiqueta de exemplo`, reason: "sample" });
    }
    if (isSampleMediaRef(item.image, { blockType: "offers", field: "items.image.alt" })) {
      issues.push({ blockId: block.id, blockType: "offers", fieldPath: `items.${item.id}.image`, label: `Serviços · "${itemName}": imagem de exemplo`, reason: "sample" });
    }
  }
}

function collectProofSamples(block: SiteProofBlock, issues: SitePublishIssue[]) {
  if (isSampleTextValue(block.props.eyebrow, { blockType: "proof", field: "eyebrow" })) {
    issues.push({ blockId: block.id, blockType: "proof", fieldPath: "eyebrow", label: "Depoimentos: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.title, { blockType: "proof", field: "title" })) {
    issues.push({ blockId: block.id, blockType: "proof", fieldPath: "title", label: "Depoimentos: título com exemplo", reason: "sample" });
  }
  for (const [idx, item] of block.props.items.entries()) {
    const labelPrefix = `Depoimento ${idx + 1}`;
    const itemCorroborated =
      isSampleTextValue(item.quote, { blockType: "proof", field: "items.quote" }) ||
      isSampleTextValue(item.author, { blockType: "proof", field: "items.author" });
    if (isSampleTextValue(item.quote, { blockType: "proof", field: "items.quote", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "proof", fieldPath: `items.${item.id}.quote`, label: `${labelPrefix}: texto de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.author, { blockType: "proof", field: "items.author", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "proof", fieldPath: `items.${item.id}.author`, label: `${labelPrefix}: autor de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.credential, { blockType: "proof", field: "items.credential", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "proof", fieldPath: `items.${item.id}.credential`, label: `${labelPrefix}: detalhe de exemplo`, reason: "sample" });
    }
  }
}

function collectGallerySamples(block: SiteGalleryBlock, issues: SitePublishIssue[]) {
  const blockCorroborated =
    isSampleTextValue(block.props.subtitle, { blockType: "gallery", field: "subtitle" }) ||
    block.props.items.some(
      item =>
        isSampleMediaRef(item.image, { blockType: "gallery", field: "items.image.alt" }) ||
        isSampleMediaRef(item.pairAfterImage, { blockType: "gallery", field: "items.pairAfterImage.alt" }),
    );
  if (isSampleTextValue(block.props.eyebrow, { blockType: "gallery", field: "eyebrow", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "gallery", fieldPath: "eyebrow", label: "Tela final: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.title, { blockType: "gallery", field: "title", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "gallery", fieldPath: "title", label: "Tela final: título com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.subtitle, { blockType: "gallery", field: "subtitle", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "gallery", fieldPath: "subtitle", label: "Tela final: subtítulo com exemplo", reason: "sample" });
  }
  if (block.variant === "showcase_rail") return;
  for (const [idx, item] of block.props.items.entries()) {
    const prefix = block.props.items.length === 1 ? "Tela final" : `Imagem ${idx + 1}`;
    const itemCorroborated =
      isSampleMediaRef(item.image, { blockType: "gallery", field: "items.image.alt" }) ||
      isSampleMediaRef(item.pairAfterImage, { blockType: "gallery", field: "items.pairAfterImage.alt" }) ||
      isSampleTextValue(item.caption, { blockType: "gallery", field: "items.caption" });
    if (isSampleMediaRef(item.image, { blockType: "gallery", field: "items.image.alt" })) {
      issues.push({ blockId: block.id, blockType: "gallery", fieldPath: `items.${item.id}.image`, label: `${prefix}: imagem de exemplo do modelo`, reason: "sample" });
    }
    if (isSampleMediaRef(item.pairAfterImage, { blockType: "gallery", field: "items.pairAfterImage.alt" })) {
      issues.push({ blockId: block.id, blockType: "gallery", fieldPath: `items.${item.id}.pairAfterImage`, label: `${prefix}: segunda imagem de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.caption, { blockType: "gallery", field: "items.caption", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "gallery", fieldPath: `items.${item.id}.caption`, label: `${prefix}: legenda de exemplo`, reason: "sample" });
    }
    if (
      isSampleTextValue(item.beforeLabel, { blockType: "gallery", field: "items.beforeLabel", corroboratedSample: itemCorroborated }) ||
      isSampleTextValue(item.afterLabel, { blockType: "gallery", field: "items.afterLabel", corroboratedSample: itemCorroborated }) ||
      isSampleTextValue(item.pairLabel, { blockType: "gallery", field: "items.pairLabel", corroboratedSample: itemCorroborated })
    ) {
      issues.push({ blockId: block.id, blockType: "gallery", fieldPath: `items.${item.id}.pairLabel`, label: `${prefix}: rótulo de exemplo`, reason: "sample" });
    }
  }
}

function collectFaqSamples(block: SiteFaqBlock, issues: SitePublishIssue[]) {
  if (isSampleTextValue(block.props.eyebrow, { blockType: "faq", field: "eyebrow" })) {
    issues.push({ blockId: block.id, blockType: "faq", fieldPath: "eyebrow", label: "Dúvidas: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.title, { blockType: "faq", field: "title" })) {
    issues.push({ blockId: block.id, blockType: "faq", fieldPath: "title", label: "Dúvidas: título com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.intro, { blockType: "faq", field: "intro" })) {
    issues.push({ blockId: block.id, blockType: "faq", fieldPath: "intro", label: "Dúvidas: introdução com exemplo", reason: "sample" });
  }
  for (const [idx, item] of block.props.items.entries()) {
    const itemCorroborated =
      isSampleTextValue(item.question, { blockType: "faq", field: "items.question" }) ||
      isSampleTextValue(item.answer, { blockType: "faq", field: "items.answer" });
    if (isSampleTextValue(item.question, { blockType: "faq", field: "items.question", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "faq", fieldPath: `items.${item.id}.question`, label: `Pergunta ${idx + 1}: texto de exemplo`, reason: "sample" });
    }
    if (isSampleTextValue(item.answer, { blockType: "faq", field: "items.answer", corroboratedSample: itemCorroborated })) {
      issues.push({ blockId: block.id, blockType: "faq", fieldPath: `items.${item.id}.answer`, label: `Resposta ${idx + 1}: texto de exemplo`, reason: "sample" });
    }
  }
}

function collectContactSamples(block: SiteContactBlock, issues: SitePublishIssue[]) {
  const blockCorroborated =
    isSampleTextValue(block.props.title, { blockType: "contact", field: "title" }) ||
    isSampleTextValue(block.props.description, { blockType: "contact", field: "description" }) ||
    isSampleTextValue(block.props.address, { blockType: "contact", field: "address" }) ||
    isSampleTextValue(block.props.hours, { blockType: "contact", field: "hours" });
  if (isSampleTextValue(block.props.eyebrow, { blockType: "contact", field: "eyebrow", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "eyebrow", label: "Contato: selo com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.title, { blockType: "contact", field: "title", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "title", label: "Contato: título com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.description, { blockType: "contact", field: "description", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "description", label: "Contato: descrição com exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.address, { blockType: "contact", field: "address", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "address", label: "Contato: endereço de exemplo", reason: "sample" });
  }
  if (isSampleTextValue(block.props.hours, { blockType: "contact", field: "hours", corroboratedSample: blockCorroborated })) {
    issues.push({ blockId: block.id, blockType: "contact", fieldPath: "hours", label: "Contato: horário de exemplo", reason: "sample" });
  }
}

function contentBlockHasFilledContent(block: SiteContentBlock): boolean {
  return Boolean(plainSiteText(block.props.body).trim());
}

function collectPilotCtaLinkIssues(
  doc: SiteDocumentV2,
  contact: ResolvedPilotContact,
  issues: SitePublishIssue[],
) {
  const checkLink = (
    href: string | undefined,
    target: {
      blockId: string | null;
      blockType?: SiteBlockType;
      fieldPath: string;
      location: string;
    },
  ) => {
    const raw = (href ?? "").trim();
    if (!raw) return;

    if (isWhatsAppUrl(raw) && contact.channel !== "whatsapp") {
      issues.push({
        blockId: target.blockId,
        ...(target.blockType ? { blockType: target.blockType } : {}),
        fieldPath: target.fieldPath,
        label: `${target.location}: o botão aponta para WhatsApp direto, mas o canal ativo é ${contact.channel === "email" ? "E-mail" : "outro"}. Remova o link direto ou troque o canal.`,
        reason: "invalid_contact",
      });
      return;
    }

    if (/^mailto:/i.test(raw)) {
      const addr = raw.replace(/^mailto:/i, "").split("?")[0]?.trim() ?? "";
      const emailCheck = validateSiteEmail(addr);
      if (!emailCheck.valid) {
        issues.push({
          blockId: target.blockId,
          ...(target.blockType ? { blockType: target.blockType } : {}),
          fieldPath: target.fieldPath,
          label: `${target.location}: ${INVALID_EMAIL_ERROR}`,
          reason: "invalid_contact",
        });
      } else if (isSampleEmailValue(addr)) {
        issues.push({
          blockId: target.blockId,
          ...(target.blockType ? { blockType: target.blockType } : {}),
          fieldPath: target.fieldPath,
          label: `${target.location}: substitua o e-mail de demonstração por um canal real.`,
          reason: "sample",
        });
      }
    }
  };

  checkLink(doc.header.ctaHref, {
    blockId: null,
    fieldPath: "header.ctaHref",
    location: "Cabeçalho",
  });
  for (const anchor of doc.header.navAnchors ?? []) {
    checkLink(anchor.href, {
      blockId: null,
      fieldPath: "header.ctaHref",
      location: "Menu do cabeçalho",
    });
  }

  for (const block of doc.blocks) {
    if (block.hidden) continue;
    if (block.type === "hero") {
      checkLink(block.props.primaryCta.href, {
        blockId: block.id,
        blockType: "hero",
        fieldPath: "primaryCta.href",
        location: "Capa",
      });
      checkLink(block.props.secondaryCta?.href, {
        blockId: block.id,
        blockType: "hero",
        fieldPath: "secondaryCta.href",
        location: "Capa (botão secundário)",
      });
    } else if (block.type === "content") {
      checkLink(block.props.cta?.href, {
        blockId: block.id,
        blockType: "content",
        fieldPath: "cta.href",
        location: "Conteúdo",
      });
    } else if (block.type === "offers") {
      checkLink(block.props.footerCta?.href, {
        blockId: block.id,
        blockType: "offers",
        fieldPath: "footerCta.href",
        location: "Serviços",
      });
      for (const item of block.props.items) {
        checkLink(item.ctaHref, {
          blockId: block.id,
          blockType: "offers",
          fieldPath: `items.${item.id}.ctaHref`,
          location: "Serviços",
        });
      }
    } else if (block.type === "contact") {
      checkLink(block.props.cta?.href, {
        blockId: block.id,
        blockType: "contact",
        fieldPath: "cta.href",
        location: "Contato",
      });
      checkLink(block.props.secondaryCta?.href, {
        blockId: block.id,
        blockType: "contact",
        fieldPath: "secondaryCta.href",
        location: "Contato (segundo botão)",
      });
    } else if (block.type === "studio_feed") {
      checkLink(block.props.linkHref, {
        blockId: block.id,
        blockType: "studio_feed",
        fieldPath: "linkHref",
        location: "Feed do Estúdio",
      });
    }
  }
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
  if (
    !contact.invalidWhatsApp &&
    !contact.invalidEmail &&
    contact.channel === "none" &&
    doc.publishWithoutContact !== true &&
    doc.pilot?.contactChannel !== "none"
  ) {
    issues.push({
      blockId: null,
      fieldPath: "contact.channel",
      label: "Configure um canal de contato ativo (WhatsApp ou e-mail).",
      reason: "missing_contact",
    });
  }
  collectPilotCtaLinkIssues(doc, contact, issues);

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
  } else if (!plainSiteText(visibleHero.props.title).trim()) {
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
      const projCorroborated =
        isSampleTextValue(project.title, { blockType: "projects", field: "title" }) ||
        isSampleTextValue(project.description, { blockType: "projects", field: "description" }) ||
        isSampleMediaRef(project.image, { blockType: "projects", field: "image.alt" });
      if (isSampleTextValue(project.title, { blockType: "projects", field: "title", corroboratedSample: projCorroborated })) {
        issues.push({
          blockId: targetBlockId,
          blockType: targetBlockType,
          fieldPath: `projects.${project.id}.title`,
          label: `Projeto "${projName}": título de exemplo`,
          reason: "sample",
        });
      }
      if (isSampleTextValue(project.category, { blockType: "projects", field: "category", corroboratedSample: projCorroborated })) {
        issues.push({
          blockId: targetBlockId,
          blockType: targetBlockType,
          fieldPath: `projects.${project.id}.category`,
          label: `Projeto "${projName}": categoria de exemplo`,
          reason: "sample",
        });
      }
      if (isSampleTextValue(project.description, { blockType: "projects", field: "description", corroboratedSample: projCorroborated })) {
        issues.push({
          blockId: targetBlockId,
          blockType: targetBlockType,
          fieldPath: `projects.${project.id}.description`,
          label: `Projeto "${projName}": texto de exemplo`,
          reason: "sample",
        });
      }
      if (isSampleMediaRef(project.image, { blockType: "projects", field: "image.alt" })) {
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

/* ------------------------------------------------------------------ */
/* Checklist única de publicação (fatia 1A — vale para página clássica e piloto) */
/* ------------------------------------------------------------------ */

export type SitePublishChecklistTarget =
  | "field"
  | "brand"
  | "whatsapp"
  | "email"
  | "samples"
  | "links"
  | "alt";

export type SitePublishChecklistItem = {
  id: string;
  label: string;
  actionLabel?: string;
  blockId?: string | null;
  fieldPath?: string;
  target?: SitePublishChecklistTarget;
  canUnhide?: boolean;
  reason?: SitePublishIssueReason | "contact_choice" | "alt";
};

export type SitePublishChecklist = {
  /** true quando não há bloqueantes e a escolha de contato (se necessária) já foi feita. */
  ready: boolean;
  blocking: SitePublishChecklistItem[];
  warnings: SitePublishChecklistItem[];
  sampleBlockIds: string[];
  sampleCount: number;
  sampleExample: string;
  hiddenContactButtonCount: number;
  needsContactChoice: boolean;
  publishWithoutContact: boolean;
  validEmail: string;
  hasWhatsApp: boolean;
  brandNeedsReview: boolean;
  emptyCtaCount: number;
  missingAltCount: number;
};

type UnknownRecord = Record<string, unknown>;

function walkMediaRefs(value: unknown, visit: (media: UnknownRecord) => void): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) walkMediaRefs(item, visit);
    return;
  }
  const obj = value as UnknownRecord;
  if (typeof obj.url === "string" && ("alt" in obj || "decorative" in obj)) {
    visit(obj);
  }
  for (const nested of Object.values(obj)) walkMediaRefs(nested, visit);
}

function countMissingImageAlt(doc: SiteDocumentV2): number {
  let missing = 0;
  const seen = new Set<object>();
  const consider = (value: unknown) => {
    walkMediaRefs(value, media => {
      if (seen.has(media)) return;
      seen.add(media);
      const url = typeof media.url === "string" ? media.url.trim() : "";
      if (!url) return;
      if (media.decorative === true) return;
      if (typeof media.alt === "string" && media.alt.trim()) return;
      missing += 1;
    });
  };
  for (const block of doc.blocks) {
    if (block.hidden) continue;
    consider(block.props);
  }
  if (doc.projects?.length) consider(doc.projects);
  return missing;
}

function countEmptyCtas(doc: SiteDocumentV2, emailCoversOffers: boolean): number {
  let empty = 0;
  const count = (cta?: { label?: string; href?: string; whatsappMessage?: string } | null) => {
    if (!cta || !cta.label?.trim()) return;
    if (cta.href?.trim()) return;
    if (cta.whatsappMessage !== undefined) return;
    empty += 1;
  };
  if (doc.header.ctaLabel?.trim() && !doc.header.ctaHref?.trim()) empty += 1;
  for (const block of doc.blocks) {
    if (block.hidden) continue;
    if (block.type === "hero") {
      count(block.props.primaryCta);
      count(block.props.secondaryCta);
    } else if (block.type === "content") {
      count(block.props.cta);
    } else if (block.type === "offers") {
      // A lista sanfonada não usa o e-mail: nela o botão sem link continua oculto.
      if (!emailCoversOffers || block.variant === "accordion_list") {
        for (const item of block.props.items) {
          count({ label: item.ctaLabel, href: item.ctaHref, whatsappMessage: item.whatsappMessage });
        }
      }
      count(block.props.footerCta);
    } else if (block.type === "contact") {
      count(block.props.cta);
      count(block.props.secondaryCta);
    }
  }
  return empty;
}

function extractSampleExample(doc: SiteDocumentV2, sampleBlockIds: string[]): string {
  const sampleIds = new Set(sampleBlockIds);
  const candidates: string[] = [];
  for (const block of doc.blocks) {
    if (!sampleIds.has(block.id)) continue;
    const json = JSON.stringify(block.props);
    const exampleMatch = json.match(/[^"{}]{0,28}\(exemplo\)[^"{}]{0,12}/i);
    if (exampleMatch?.[0]) candidates.push(exampleMatch[0].replace(/\\"/g, "").trim());
    const brandMatch = json.match(/\bSOLARA\b/i);
    if (brandMatch?.[0]) candidates.push("SOLARA");
  }
  return candidates[0] ?? "SOLARA, ‘Sérum Luminoso (exemplo)’";
}

function collectClassicSampleBlockIds(doc: SiteDocumentV2): string[] {
  const ids = new Set<string>();
  const legacy = blocksWithSampleContent(doc);
  for (const block of legacy) ids.add(block.id);
  for (const block of doc.blocks) {
    if (block.hidden || block.type === "studio_feed") continue;
    const json = JSON.stringify(block.props);
    if (/\(exemplo\)/i.test(json) || /\bsolara\b/i.test(json)) ids.add(block.id);
  }
  return [...ids];
}

export function buildSitePublishChecklist(
  doc: SiteDocumentV2,
  options: { brandName?: string | null; brandWhatsApp?: string | null } = {},
): SitePublishChecklist {
  const isPilot = isPorDentroPilotDocument(doc);
  const audit = auditSitePublishReadiness(doc, options);
  const blocking: SitePublishChecklistItem[] = [];
  const warnings: SitePublishChecklistItem[] = [];
  const publishWithoutContact = isContactOptedOut(doc);
  // No piloto com e-mail ativo os botões viram `mailto:`, então nenhum fica oculto.
  const contactGoesToEmail = isPilot && audit.contact.channel === "email";
  const hiddenContactButtonCount = contactGoesToEmail
    ? 0
    : auditSiteDocumentWhatsApp(doc, "").unconfiguredLocations.length;

  const emailCheck = validateSiteEmail(doc.contact.email);
  const validEmail = emailCheck.valid && !isSampleEmailValue(doc.contact.email) ? emailCheck.normalized : "";

  let hasWhatsApp = false;
  if (isPilot) {
    hasWhatsApp = audit.contact.channel === "whatsapp";
    for (const issue of audit.issues) {
      if (issue.reason === "missing_required" || issue.reason === "hidden_required" || issue.reason === "invalid_contact") {
        blocking.push({
          id: `${issue.blockId ?? "global"}-${issue.fieldPath}-${issue.reason}`,
          label: issue.label,
          actionLabel: issue.blockId ? "Editar" : "Corrigir",
          blockId: issue.blockId,
          fieldPath: issue.fieldPath,
          target: "field",
          canUnhide: issue.canUnhide,
          reason: issue.reason,
        });
      }
    }
  } else {
    const visibleHero = doc.blocks.find(block => block.type === "hero" && !block.hidden);
    const heroBlock = visibleHero ?? doc.blocks.find(block => block.type === "hero");
    if (!visibleHero || !plainSiteText(visibleHero.type === "hero" ? visibleHero.props.title : "").trim()) {
      blocking.push({
        id: "title",
        label: visibleHero ? "Preencha o título da capa." : "Falta o título da página.",
        actionLabel: "Editar capa",
        blockId: heroBlock?.id ?? null,
        fieldPath: "title",
        target: "field",
        reason: "missing_required",
      });
    }
    if (!doc.slug.trim()) {
      blocking.push({
        id: "slug",
        label: "Endereço inválido.",
        actionLabel: "Corrigir",
        fieldPath: "slug",
        target: "field",
        reason: "missing_required",
      });
    }
    const pageWa = (doc.contact.whatsappNumber ?? "").trim();
    if (pageWa) {
      const check = validateWhatsAppNumber(pageWa);
      if (!check.valid) {
        blocking.push({
          id: "invalid-whatsapp",
          label: check.error ?? "WhatsApp inválido.",
          actionLabel: "Corrigir",
          fieldPath: "contact.whatsappNumber",
          target: "whatsapp",
          reason: "invalid_contact",
        });
      }
    }
    if (!emailCheck.empty && !emailCheck.valid) {
      blocking.push({
        id: "invalid-email",
        label: emailCheck.error ?? "Informe um e-mail válido.",
        actionLabel: "Corrigir",
        fieldPath: "contact.email",
        target: "email",
        reason: "invalid_contact",
      });
    }
    hasWhatsApp = Boolean(resolveEffectiveWhatsAppNumber(doc, options.brandWhatsApp));
  }

  // Marca genérica / de demonstração
  const brand = isPilot ? audit.brand : resolvePilotBrand(doc, options.brandName);
  const brandNeedsReview = isPilot
    ? Boolean(audit.issues.some(issue => issue.reason === "missing_identity" || (issue.reason === "sample" && issue.blockId === null && issue.fieldPath === "brandDisplayName")))
    : !brand.value || brand.isSample || isPlaceholderBrandName(brand.value) || /^texto em ciclo$/i.test(brand.value.trim());
  if (brandNeedsReview) {
    warnings.push({
      id: "brand",
      label: brand.isSample || /^texto em ciclo$/i.test(brand.value.trim())
        ? "Sua marca ainda está com nome genérico"
        : "Configure o nome da sua marca",
      actionLabel: "Configurar em Identidade",
      target: "brand",
      reason: "missing_identity",
    });
  }

  // Conteúdo de exemplo (exige confirmação explícita, não bloqueia)
  const sampleSet = new Set<string>();
  if (isPilot) {
    for (const issue of audit.issues) {
      if (issue.reason === "sample" && issue.blockId) sampleSet.add(issue.blockId);
    }
  } else {
    for (const id of collectClassicSampleBlockIds(doc)) sampleSet.add(id);
  }
  const sampleBlockIds = [...sampleSet];
  const sampleCount = sampleBlockIds.length;
  const sampleExample = sampleCount > 0 ? extractSampleExample(doc, sampleBlockIds) : "";
  if (sampleCount > 0) {
    warnings.push({
      id: "samples",
      label: `${sampleCount} ${sampleCount === 1 ? "bloco ainda tem textos de exemplo" : "blocos ainda têm textos de exemplo"} do modelo (ex.: ${sampleExample})`,
      actionLabel: "Revisar bloco a bloco",
      blockId: sampleBlockIds[0] ?? null,
      target: "samples",
      reason: "sample",
    });
  }

  // Contato: WhatsApp nunca bloqueia sozinho; e-mail válido ou opt-in explícito resolvem.
  let needsContactChoice = false;
  if (!hasWhatsApp) {
    if (publishWithoutContact) {
      // Explicit opt-in: nothing to warn.
    } else if (validEmail) {
      warnings.push({
        id: "contact",
        label: contactGoesToEmail
          ? "Sem WhatsApp, os botões de contato vão para o seu e-mail"
          : hiddenContactButtonCount > 0
            ? `Sem WhatsApp, ${hiddenContactButtonCount} ${hiddenContactButtonCount === 1 ? "botão de contato fica oculto" : "botões de contato ficam ocultos"}`
            : "Sem WhatsApp, os botões de contato ficam ocultos",
        actionLabel: "Adicionar WhatsApp",
        fieldPath: "contact.whatsappNumber",
        target: "whatsapp",
        reason: "missing_contact",
      });
    } else {
      needsContactChoice = true;
      warnings.push({
        id: "contact",
        label: "Sem WhatsApp nem e-mail, sua página fica sem contato",
        actionLabel: "Adicionar WhatsApp",
        fieldPath: "contact.whatsappNumber",
        target: "whatsapp",
        reason: "contact_choice",
      });
    }
  }

  const emptyCtaCount = countEmptyCtas(doc, !isPilot && !publishWithoutContact && Boolean(validEmail));
  if (emptyCtaCount > 0) {
    warnings.push({
      id: "links",
      label: `${emptyCtaCount} ${emptyCtaCount === 1 ? "botão sem link de destino fica oculto" : "botões sem link de destino ficam ocultos"}`,
      actionLabel: "Revisar links",
      target: "links",
      reason: "missing_required",
    });
  }
  const missingAltCount = countMissingImageAlt(doc);
  if (missingAltCount > 0) {
    warnings.push({
      id: "alt",
      label: `${missingAltCount} ${missingAltCount === 1 ? "imagem sem descrição" : "imagens sem descrição"}`,
      actionLabel: "Adicionar descrição",
      target: "alt",
      reason: "alt",
    });
  }

  return {
    ready: blocking.length === 0 && !needsContactChoice,
    blocking,
    warnings,
    sampleBlockIds,
    sampleCount,
    sampleExample,
    hiddenContactButtonCount,
    needsContactChoice,
    publishWithoutContact,
    validEmail,
    hasWhatsApp,
    brandNeedsReview,
    emptyCtaCount,
    missingAltCount,
  };
}
