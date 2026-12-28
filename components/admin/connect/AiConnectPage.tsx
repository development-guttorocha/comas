"use client";

import Link from "next/link";
import { useState } from "react";
import AdminShell from "../AdminShell";
import styles from "../admin.module.css";
import AiConnect from "./AiConnect";
import c from "./connect.module.css";

export default function AiConnectPage({ owner }: { owner: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <AdminShell crumbs={[{ label: "Conexões", href: "/admin/chaves" }, { label: "Conectar IA" }]}>
      <div className={styles.sheet}>
        <div className={styles.page}>
          <div className={c.page}>
            {done ? (
              <div role="status" style={{ display: "grid", gap: 20 }}>
                <h1 className={c.title}>IA conectada</h1>
                <p className={styles.subtitle}>Agora é só escrever a ideia: ela monta o texto de cada página do post.</p>
                <div className={c.done}>
                  <Link href="/admin/inicio" className={`${styles.button} ${styles.primary}`}>Criar um post</Link>
                  <Link href="/admin/chaves" className={`${styles.button} ${styles.ghost}`}>Ver conexões</Link>
                </div>
              </div>
            ) : (
              <>
                <h1 className={c.title}>Conecte a IA que escreve os seus posts</h1>
                {owner ? <AiConnect onConnected={() => setDone(true)} /> : <p className={styles.subtitle}>Só quem é dono deste espaço pode conectar a IA. Peça para essa pessoa abrir esta página.</p>}
              </>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
