// Pure helpers for the "Pedir meu espaço" form, safe to import in client components.
import { isReservedWorkspaceId } from "@/lib/workspaces/sitePath";

export const SPACE_HOST = "izibizi.app";
export const APPROVAL_DAYS = 5;

export type SpaceRequest = {
  slug: string;
  name: string;
  email: string;
  phone: string;
  document: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  x: string;
  linkedin: string;
  site: string;
  address: string;
};

/** Social fields shown in the form, in order. Instagram or TikTok is required. */
export const SOCIAL_FIELDS = [
  { key: "instagram", label: "Instagram", kind: "handle" },
  { key: "tiktok", label: "TikTok", kind: "handle" },
  { key: "youtube", label: "YouTube", kind: "handle" },
  { key: "x", label: "X (Twitter)", kind: "handle" },
  { key: "linkedin", label: "LinkedIn", kind: "url", placeholder: "linkedin.com/in/seu-perfil" },
  { key: "site", label: "Site", kind: "url", placeholder: "seusite.com.br" },
] as const;

export type SocialKey = (typeof SOCIAL_FIELDS)[number]["key"];
export const REQUIRED_SOCIAL_MESSAGE = "Informe pelo menos o Instagram ou o TikTok.";

const HANDLE_HOSTS: Record<string, RegExp> = {
  instagram: /^https?:\/\/(www\.)?instagram\.com\//i,
  tiktok: /^https?:\/\/(www\.)?tiktok\.com\//i,
  youtube: /^https?:\/\/(www\.|m\.)?youtube\.com\//i,
  x: /^https?:\/\/(www\.)?(x|twitter)\.com\//i,
};

/** Accepts "@perfil", "perfil" or a profile URL and keeps just the handle. */
export function toHandle(key: string, raw: string): string {
  return raw
    .trim()
    .replace(HANDLE_HOSTS[key] ?? /^$/, "")
    .replace(/^@+/, "")
    .replace(/[/?#].*$/, "");
}

const HANDLE_RE: Record<string, RegExp> = {
  instagram: /^[a-z0-9._]{1,30}$/i,
  tiktok: /^[a-z0-9._]{2,24}$/i,
  youtube: /^[a-z0-9._-]{3,30}$/i,
  x: /^[a-z0-9_]{1,15}$/i,
};
const URL_LIKE = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i;

export type SpaceRequestErrors = Partial<Record<keyof SpaceRequest, string>>;

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,47}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Lowercases and turns spaces/accents into the address form, without trimming a trailing hyphen mid-typing. */
export function toSlug(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, 48);
}

/** Why a slug can't be used, or null when its shape is fine (availability is checked on the server). */
export function slugProblem(slug: string): string | null {
  if (slug.length < 2) return "Use pelo menos 2 letras ou números.";
  if (!SLUG_RE.test(slug) || slug.endsWith("-")) return "Use só letras minúsculas, números e hífens, sem hífen no fim.";
  if (isReservedWorkspaceId(slug)) return "Esse endereço é reservado. Escolha outro.";
  return null;
}

const digits = (s: string) => s.replace(/\D/g, "");

export function isValidCpf(raw: string): boolean {
  const d = digits(raw);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const check = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}

export function isValidCnpj(raw: string): boolean {
  const d = digits(raw);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const check = (len: number) => {
    const weights = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = weights.reduce((acc, w, i) => acc + w * Number(d[i]), 0);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return check(12) === Number(d[12]) && check(13) === Number(d[13]);
}

/** Formats CPF (000.000.000-00) or CNPJ (00.000.000/0000-00) as the person types. */
export function formatDocument(raw: string): string {
  const d = digits(raw).slice(0, 14);
  if (d.length <= 11) {
    return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  }
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

/** Formats a Brazilian phone ((11) 91234-5678) as the person types. */
export function formatPhone(raw: string): string {
  const d = digits(raw).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

/** Normalizes untrusted input and lists what is wrong with it, field by field. */
export function parseSpaceRequest(input: Record<string, unknown>): { data: SpaceRequest; errors: SpaceRequestErrors } {
  const data: SpaceRequest = {
    slug: toSlug(clean(input.slug, 60)).replace(/-+$/, ""),
    name: clean(input.name, 120),
    email: clean(input.email, 160).toLowerCase(),
    phone: clean(input.phone, 30),
    document: clean(input.document, 30),
    instagram: toHandle("instagram", clean(input.instagram, 120)),
    tiktok: toHandle("tiktok", clean(input.tiktok, 120)),
    youtube: toHandle("youtube", clean(input.youtube, 120)),
    x: toHandle("x", clean(input.x, 120)),
    linkedin: clean(input.linkedin, 200),
    site: clean(input.site, 200),
    address: clean(input.address, 240),
  };
  const errors: SpaceRequestErrors = {};
  const slugError = slugProblem(data.slug);
  if (slugError) errors.slug = slugError;
  if (data.name.length < 2) errors.name = "Informe seu nome.";
  if (!EMAIL_RE.test(data.email)) errors.email = "Informe um e-mail válido.";
  const phone = digits(data.phone);
  if (phone.length < 10 || phone.length > 13) errors.phone = "Informe o telefone com DDD.";
  const doc = digits(data.document);
  if (doc.length === 11 ? !isValidCpf(doc) : doc.length === 14 ? !isValidCnpj(doc) : true) {
    errors.document = "Informe um CPF ou CNPJ válido.";
  }
  for (const f of SOCIAL_FIELDS) {
    const v = data[f.key];
    if (!v) continue;
    if (f.kind === "handle" ? !HANDLE_RE[f.key]!.test(v) : !URL_LIKE.test(v)) {
      errors[f.key] = f.kind === "handle" ? "Use só o @, sem espaços." : "Informe um endereço válido.";
    }
  }
  if (!data.instagram && !data.tiktok) {
    errors.instagram ??= REQUIRED_SOCIAL_MESSAGE;
    errors.tiktok ??= REQUIRED_SOCIAL_MESSAGE;
  }
  return { data, errors };
}
