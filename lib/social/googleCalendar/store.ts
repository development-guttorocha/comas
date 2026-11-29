import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";

export type GoogleConnection = {
  owner_email: string;
  encrypted_refresh_token: string;
  google_account: string;
  calendar_id: string | null;
  calendar_name: string | null;
  updated_at: string;
};

async function rows<T>(query: Record<string, string>, method = "GET", body?: object): Promise<T[]> {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Armazenamento da conexão indisponível.");
  const response = await fetch(`${config.url}/rest/v1/comas_google_calendar_connections?${new URLSearchParams(query)}`, {
    method, cache: "no-store", signal: AbortSignal.timeout(8_000),
    headers: supabaseHeaders(config.key, { Prefer: method === "POST" ? "resolution=merge-duplicates,return=representation" : "return=representation" }),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Armazenamento da conexão indisponível.");
  return await response.json() as T[];
}

export async function getGoogleConnection(owner: string): Promise<GoogleConnection | null> {
  const [row] = await rows<GoogleConnection>({ owner_email: `eq.${owner}`, select: "owner_email,encrypted_refresh_token,google_account,calendar_id,calendar_name,updated_at" });
  return row ?? null;
}

export async function saveGoogleConnection(owner: string, encryptedRefreshToken: string, account: string): Promise<void> {
  await rows<GoogleConnection>({ on_conflict: "owner_email", select: "owner_email" }, "POST", {
    owner_email: owner,
    encrypted_refresh_token: encryptedRefreshToken,
    google_account: account,
    calendar_id: null,
    calendar_name: null,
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
