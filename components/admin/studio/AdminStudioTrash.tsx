"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { SocialTrashItem } from "@/lib/social/types";
import type { GoogleCalendarSyncResult } from "@/lib/social/googleCalendar/sync";
import AdminShell from "../AdminShell";
import { api, Toast, useToast } from "../client";
import { GOOGLE_CALENDAR_SETTINGS_HREF, googleSyncTrashWarning } from "./googleSyncFeedback";
import styles from "../admin.module.css";
import st from "./studioTrash.module.css";

const expirationDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const formatLabel: Record<SocialTrashItem["format"], string> = {
  carousel: "Carrossel",
  reel: "Vídeo",
  single_card: "Imagem única",
  studio_doc: "Post do Estúdio",
};
const endpoint = "/api/social/posts";

export default function AdminStudioTrash() {
  const [items, setItems] = useState<SocialTrashItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);
  const { toast, show, clear } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const arrivedWithSyncError = searchParams.get("googleSync") === "error";

  useEffect(() => {
    let active = true;
    api<{ items: SocialTrashItem[] }>(`${endpoint}?trash=1`)
      .then(data => { if (active) setItems(data.items); })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, []);

  async function restore(item: SocialTrashItem) {
    setRestoring(item.id);
    try {
      const data = await api<{ googleSync?: GoogleCalendarSyncResult }>(endpoint, { method: "POST", body: { action: "restore_post", id: item.id } });
      setItems(list => list?.filter(post => post.id !== item.id) ?? []);
      const warning = googleSyncTrashWarning(data.googleSync, "restore");
      if (warning) {
        show(
          warning.text,
          "bad",
          warning.needsReconnect
            ? { action: { label: "Reconectar Google", onClick: () => router.push(GOOGLE_CALENDAR_SETTINGS_HREF) } }
            : undefined,
        );
      } else {
        show("Post restaurado.");
      }
    } catch (err) {
      if ((err as { status?: number }).status === 404) {
        setItems(list => list?.filter(post => post.id !== item.id) ?? []);
      }
      show(err);
    } finally {
      setRestoring(null);
    }
  }

  return (
    <AdminShell crumbs={[{ label: "Meus posts", href: "/admin/estudio" }, { label: "Lixeira" }]}>
      <div className={styles.sheet}>
        <div className={styles.page}>
          <h1 className={styles.title}>Lixeira</h1>
          <p className={styles.subtitle}>Você pode restaurar posts e vídeos por 30 dias. Depois desse prazo, eles são excluídos definitivamente.</p>
          {arrivedWithSyncError ? (
            <div className={styles.panel} role="alert" style={{ padding: "10px 14px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, background: "#fdf6ea", borderColor: "#f0d7ad" }}>
              <span style={{ fontSize: 13 }}>
                Post movido para a lixeira no izibizi, mas pode não ter atualizado o Google Calendar. Confira sua agenda ou reconecte.
              </span>
              <Link href={GOOGLE_CALENDAR_SETTINGS_HREF} className={`${styles.button} ${styles.small} ${styles.primary}`}>
                Reconectar Google →
              </Link>
            </div>
          ) : null}

          {loadError ? <p role="alert">Não foi possível carregar a lixeira. Recarregue a página para tentar novamente.</p>
            : items === null ? <p role="status">Carregando lixeira…</p>
              : items.length === 0 ? <p className={styles.emptyBody}>A lixeira está vazia.</p>
                : (
                  <ul className={st.list} aria-label="Itens na lixeira">
                    {items.map(item => (
                      <li key={item.id} className={st.item}>
                        <div>
                          <strong>{item.title || "Sem título"}</strong>
                          <div className={styles.subtitle}>
                            {formatLabel[item.format]} · Disponível até{" "}
                            <time dateTime={item.expiresAt}>{expirationDate.format(new Date(item.expiresAt))}</time>
                          </div>
                        </div>
                        <button
                          type="button"
                          className={styles.button}
                          disabled={restoring !== null}
                          aria-label={`Restaurar ${item.title || "post sem título"}`}
                          onClick={() => void restore(item)}
                        >
                          {restoring === item.id ? "Restaurando…" : "Restaurar"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
        </div>
      </div>
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
