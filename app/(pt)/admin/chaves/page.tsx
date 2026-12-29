import type { Metadata } from "next";
import AdminKeys, { type GoogleCardStatus } from "@/components/admin/AdminKeys";
import { getRuntimeEnvSafe, listAccessEmails, listKeysFor } from "@/lib/admin/apiKeys";
import { requireSocialSession, workspaceIdOf } from "@/lib/social/auth";
import { loadGoogleConfig, missingGoogleSettings } from "@/lib/social/googleCalendar/oauth";
import { getGoogleConnection, googleOwnerKey, GoogleStorageMissingError } from "@/lib/social/googleCalendar/store";
import { getSupabaseConfig } from "@/lib/supabase";

export const metadata: Metadata = {
  title: "Conexões e Acesso · Admin · izibizi",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

async function loadGoogleCardStatus(ws: string, email?: string): Promise<GoogleCardStatus> {
  const config = await loadGoogleConfig();
  const sb = getSupabaseConfig();
  if (!config || !sb) {
    return {
      configured: false,
      connected: false,
      missing: [...missingGoogleSettings(await getRuntimeEnvSafe()), ...(sb ? [] : ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"])],
    };
  }
  if (!email) {
    return { configured: true, connected: false };
  }
  try {
    const conn = await getGoogleConnection(googleOwnerKey(ws, email));
    if (!conn) return { configured: true, connected: false };
    return {
      configured: true,
      connected: true,
      account: conn.google_account,
      calendarName: conn.calendar_name,
    };
  } catch (err) {
    if (err instanceof GoogleStorageMissingError) {
      return { configured: true, connected: false, storageError: err.message, storageMissing: true };
    }
    return {
      configured: true,
      connected: false,
      storageError: "Não foi possível consultar a conexão do Google Calendar no banco.",
      storageMissing: false,
    };
  }
}

export default async function AdminKeysPage({
  searchParams,
}: {
  searchParams: Promise<{ abrir?: string }>;
}) {
  const session = await requireSocialSession("/admin/chaves");
  const ws = workspaceIdOf(session);
  const showAccessEmails = session.platformAdmin === true;
  const [{ abrir }, keys, accessEmails] = await Promise.all([
    searchParams,
    listKeysFor(ws, showAccessEmails),
    showAccessEmails ? listAccessEmails() : Promise.resolve([]),
  ]);
  const googleStatus = await loadGoogleCardStatus(ws, session.email);
  return (
    <AdminKeys
      initial={keys}
      initialEmails={accessEmails}
      currentUserEmail={session.email}
      initialOpen={abrir}
      googleStatus={googleStatus}
      showAccessEmails={showAccessEmails}
    />
  );
}
