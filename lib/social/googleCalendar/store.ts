import { promises as fs } from "node:fs";
import path from "node:path";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { assertWorkspaceId, DEFAULT_WORKSPACE_ID, localStudioFile, settingsRowId } from "@/lib/workspaces/scope";

export type GoogleConnection = {
  owner_email: string;
  encrypted_refresh_token: string;
  google_account: string;
  calendar_id: string | null;
  calendar_name: string | null;
  updated_at: string;
};

export type GoogleEventLink = {
  postId: string;
  eventId: string;
  calendarId: string;
  date: string;
  syncedAt: string;
};

/** PostgREST answers 404 when the table was never created in Supabase. */
export class GoogleStorageMissingError extends Error {
  constructor() {
    super("A tabela comas_google_calendar_connections não existe no Supabase. Aplique supabase/comas_google_calendar_connections.sql no SQL Editor.");
  }
}

const LINKS_SETTINGS_KEY = "google_event_links";
const LOCAL_LINKS_NAME = "google-event-links.json";

async function rows<T>(query: Record<string, string>, method = "GET", body?: object): Promise<T[]> {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Armazenamento da conexão indisponível.");
  const response = await fetch(`${config.url}/rest/v1/comas_google_calendar_connections?${new URLSearchParams(query)}`, {
    method, cache: "no-store", signal: AbortSignal.timeout(8_000),
    headers: supabaseHeaders(config.key, { Prefer: method === "POST" ? "resolution=merge-duplicates,return=representation" : "return=representation" }),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 404) throw new GoogleStorageMissingError();
  if (!response.ok) throw new Error("Armazenamento da conexão indisponível.");
  return await response.json() as T[];
}

/**
 * Row key of a person's Google connection in a workspace: the e-mail in `default` (today's rows), and
 * `<workspace>:<e-mail>` elsewhere, so each workspace can use its own calendar. The token stays encrypted with
 * the e-mail alone.
 */
export function googleOwnerKey(workspaceId: string, email: string): string {
  return workspaceId === DEFAULT_WORKSPACE_ID ? email : `${assertWorkspaceId(workspaceId)}:${email}`;
}

export async function getGoogleConnection(owner: string): Promise<GoogleConnection | null> {
  const [row] = await rows<GoogleConnection>({ owner_email: `eq.${owner}`, select: "owner_email,encrypted_refresh_token,google_account,calendar_id,calendar_name,updated_at" });
  return row ?? null;
}

export async function saveGoogleConnection(
  owner: string,
  encryptedRefreshToken: string,
  account: string,
  calendar?: { id: string; name: string } | null,
): Promise<void> {
  await rows<GoogleConnection>({ on_conflict: "owner_email", select: "owner_email" }, "POST", {
    owner_email: owner,
    encrypted_refresh_token: encryptedRefreshToken,
    google_account: account,
    calendar_id: calendar?.id ?? null,
    calendar_name: calendar?.name ?? null,
    updated_at: new Date().toISOString(),
  });
}

export async function selectGoogleCalendar(owner: string, id: string, name: string): Promise<void> {
  const updated = await rows<{ owner_email: string }>({ owner_email: `eq.${owner}`, select: "owner_email" }, "PATCH", {
    calendar_id: id, calendar_name: name, updated_at: new Date().toISOString(),
  });
  if (!updated.length) throw new Error("Conexão Google não encontrada.");
}

export async function deleteGoogleConnection(owner: string): Promise<void> {
  await rows<GoogleConnection>({ owner_email: `eq.${owner}`, select: "owner_email" }, "DELETE");
}

/* ==================== G02: Post <-> Google Event ID links ==================== */

async function readLocalLinks(ws: string): Promise<Record<string, GoogleEventLink>> {
  try {
    const raw = await fs.readFile(localStudioFile(ws, LOCAL_LINKS_NAME), "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, GoogleEventLink>) : {};
  } catch {
    return {};
  }
}

async function writeLocalLinks(ws: string, map: Record<string, GoogleEventLink>): Promise<void> {
  await fs.mkdir(path.dirname(localStudioFile(ws, LOCAL_LINKS_NAME)), { recursive: true });
  await fs.writeFile(localStudioFile(ws, LOCAL_LINKS_NAME), `${JSON.stringify(map, null, 2)}\n`, "utf8");
}

export async function readGoogleEventLinksStrict(ws: string): Promise<Record<string, GoogleEventLink>> {
  const sb = getSupabaseConfig();
  if (sb) {
    const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${encodeURIComponent(settingsRowId(ws, LINKS_SETTINGS_KEY))}&select=theme`, {
      headers: supabaseHeaders(sb.key),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      throw new Error("Não foi possível consultar os vínculos do Google Calendar no banco.");
    }
    const list = (await res.json()) as Array<{ theme?: { links?: Record<string, GoogleEventLink> } }>;
    if (list[0]?.theme?.links && typeof list[0].theme.links === "object") {
      return list[0].theme.links;
    }
    return {};
  }
  return readLocalLinks(ws);
}

export async function listGoogleEventLinks(ws: string, options?: { strict?: boolean }): Promise<Record<string, GoogleEventLink>> {
  if (options?.strict) {
    return readGoogleEventLinksStrict(ws);
  }
  try {
    return await readGoogleEventLinksStrict(ws);
  } catch {
    return {};
  }
}

async function persistGoogleEventLinks(ws: string, links: Record<string, GoogleEventLink>): Promise<void> {
  const sb = getSupabaseConfig();
  if (sb) {
    const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
      method: "POST",
      headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify({ id: settingsRowId(ws, LINKS_SETTINGS_KEY), theme: { links }, updated_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(8_000),
    }).catch(() => null);
    if (!res || !res.ok) {
      throw new Error("Não foi possível registrar o vínculo do evento no banco.");
    }
    return;
  }
  await writeLocalLinks(ws, links);
}

export async function setGoogleEventLink(ws: string, link: GoogleEventLink): Promise<void> {
  const links = await readGoogleEventLinksStrict(ws);
  links[link.postId] = link;
  await persistGoogleEventLinks(ws, links);
}

export async function deleteGoogleEventLink(ws: string, postId: string): Promise<void> {
  const links = await readGoogleEventLinksStrict(ws);
  if (!(postId in links)) return;
  delete links[postId];
  await persistGoogleEventLinks(ws, links);
}
