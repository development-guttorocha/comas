"use client";

import { useEffect, useState } from "react";
import type { SocialTrashItem } from "@/lib/social/types";
import AdminShell from "../AdminShell";
import { api, Toast, useToast } from "../client";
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
      await api(endpoint, { method: "POST", body: { action: "restore_post", id: item.id } });
      setItems(list => list?.filter(post => post.id !== item.id) ?? []);
      show("Post restaurado.");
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
