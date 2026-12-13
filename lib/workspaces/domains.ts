import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { assertWorkspaceId, DEFAULT_WORKSPACE_ID } from "./scope";
import { WorkspaceError } from "./workspaces";

/**
 * Which workspace's public site a domain shows. Domains are listed in `comas_workspace_domains`; any other
 * host (the Vercel domain, localhost, previews) keeps showing the `default` workspace's site, as before.
 */

const HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
const TIMEOUT_MS = 4_000;
const CACHE_TTL_MS = 60_000;

let cache: { at: number; map: Map<string, string> } | null = null;

export class DomainStorageMissingError extends WorkspaceError {
  constructor() {
    super("Falta a tabela de domínios. Rode supabase/comas_workspace_domains.sql no SQL Editor do Supabase.", 503);
  }
}

/** `Site.com.br:443` → `site.com.br`; anything that is not a plain host name → null. */
export function normalizeHost(raw: string | null | undefined): string | null {
  const host = (raw ?? "").split(",")[0]!.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  return host.length <= 253 && HOST.test(host) ? host : null;
}

async function rest(path: string, init: RequestInit = {}): Promise<Response | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  return fetch(`${sb.url}/rest/v1/${path}`, {
    ...init,
    headers: supabaseHeaders(sb.key, init.headers as Record<string, string> | undefined),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
}

async function loadDomainMap(): Promise<Map<string, string>> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.map;
  const res = await rest("comas_workspace_domains?select=host,workspace_id&limit=5000");
  // Missing table or database down: keep the last known map, or serve `default` everywhere.
  if (!res?.ok) return cache?.map ?? new Map();
  const rows = (await res.json().catch(() => [])) as Array<{ host: string; workspace_id: string }>;
  const map = new Map(rows.map(r => [r.host, r.workspace_id]));
  cache = { at: Date.now(), map };
  return map;
}

export function clearDomainCache() {
  cache = null;
}

/** The workspace whose site a request host shows; `www.` falls back to the bare domain. */
export async function workspaceForHost(rawHost: string | null | undefined): Promise<string> {
  const host = normalizeHost(rawHost);
  if (!host) return DEFAULT_WORKSPACE_ID;
  const map = await loadDomainMap();
  return map.get(host) ?? (host.startsWith("www.") ? map.get(host.slice(4)) : undefined) ?? DEFAULT_WORKSPACE_ID;
}

/** Workspace for the current request's host, read from the forwarded host first (Vercel). */
export async function workspaceForRequestHeaders(hdrs: { get(name: string): string | null }): Promise<string> {
  return workspaceForHost(hdrs.get("x-forwarded-host") || hdrs.get("host"));
}

/**
 * Whether the request came in on a domain linked to a workspace in Espaços. Any other host (the platform
 * domain, previews, localhost) shows the Dot Comas landing at `/`.
 */
export async function isLinkedSiteHost(hdrs: { get(name: string): string | null }): Promise<boolean> {
  const host = normalizeHost(hdrs.get("x-forwarded-host") || hdrs.get("host"));
  if (!host) return false;
  const map = await loadDomainMap();
  return map.has(host) || (host.startsWith("www.") && map.has(host.slice(4)));
}

export async function listWorkspaceDomains(workspaceId: string): Promise<string[]> {
  const ws = assertWorkspaceId(workspaceId);
  const res = await rest(`comas_workspace_domains?workspace_id=eq.${ws}&select=host&order=host.asc`);
  if (!res) return [];
  if (res.status === 404) return [];
  if (!res.ok) throw new WorkspaceError("Não foi possível ler os domínios.", 503);
  return ((await res.json()) as Array<{ host: string }>).map(r => r.host);
}

export async function addWorkspaceDomain(workspaceId: string, rawHost: string): Promise<void> {
  const ws = assertWorkspaceId(workspaceId);
  const host = normalizeHost(rawHost.replace(/^https?:\/\//i, "").split("/")[0]);
  if (!host) throw new WorkspaceError("Informe só o domínio, como meusite.com.br.");
  if (!getSupabaseConfig()) throw new WorkspaceError("Domínios precisam do Supabase configurado.", 503);
  const res = await rest("comas_workspace_domains", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ host, workspace_id: ws }),
  });
  if (!res) throw new WorkspaceError("Não foi possível salvar o domínio.", 503);
  if (res.status === 409) throw new WorkspaceError("Esse domínio já está ligado a um espaço.", 409);
  if (res.status === 404) throw new DomainStorageMissingError();
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (/PGRST205|42P01|does not exist/i.test(text)) throw new DomainStorageMissingError();
    throw new WorkspaceError("Não foi possível salvar o domínio.", 503);
  }
  clearDomainCache();
}

export async function removeWorkspaceDomain(workspaceId: string, rawHost: string): Promise<void> {
  const ws = assertWorkspaceId(workspaceId);
  const host = normalizeHost(rawHost);
  if (!host) throw new WorkspaceError("Domínio inválido.");
  const res = await rest(`comas_workspace_domains?workspace_id=eq.${ws}&host=eq.${encodeURIComponent(host)}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
  if (!res?.ok) throw new WorkspaceError("Não foi possível remover o domínio.", 503);
  clearDomainCache();
}
