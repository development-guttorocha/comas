import type { Metadata } from "next";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { RestoreDocumentButton, RetryDocumentButton } from "@/components/admin/documents/DocumentActions";
import admin from "@/components/admin/admin.module.css";
import styles from "@/components/admin/documents/documents.module.css";
import { listTrashedDocuments } from "@/lib/documents/store";
import { requireSocialSession, workspaceIdOf } from "@/lib/social/auth";

export const metadata: Metadata = {
  title: "Lixeira de documentos · izibizi",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Sao_Paulo" });

export default async function DocumentsTrashPage({ searchParams }: { searchParams: Promise<{ pagina?: string | string[] }> }) {
  const session = await requireSocialSession("/admin/documentos/lixeira");
  const { pagina } = await searchParams;
  const page = typeof pagina === "string" && /^\d{1,6}$/.test(pagina) ? Math.max(1, Number(pagina)) : 1;
  const result = await listTrashedDocuments(workspaceIdOf(session), page).catch(() => null);

  return <AdminShell crumbs={[{ label: "Documentos", href: "/admin/documentos" }, { label: "Lixeira" }]}>
    <div className={styles.workspace}>
      <header className={styles.editorHeader}>
        <div>
          <h1 className={admin.title}>Lixeira de documentos</h1>
          <p className={admin.hint}>Os documentos ficam disponíveis para restauração por 30 dias.</p>
        </div>
        <Link href="/admin/documentos" className={admin.button}>Voltar aos documentos</Link>
      </header>
      <div className={styles.paper}>
        {!result ? <div className={styles.empty}>
          <p role="alert">Não foi possível carregar a lixeira.</p>
          <RetryDocumentButton />
        </div> : result.documents.length ? <ul className={styles.list}>
          {result.documents.map(doc => <li key={doc.id} className={styles.trashRow}>
              <span className={styles.trashDetails}>
                <strong>{doc.title}</strong>
                <small>Movido em {dateFormat.format(new Date(doc.deletedAt))} · {doc.remainingDays} {doc.remainingDays === 1 ? "dia restante" : "dias restantes"}</small>
              </span>
              <RestoreDocumentButton id={doc.id} />
            </li>)}
        </ul> : <p className={styles.empty}>{page === 1 ? "A lixeira está vazia." : "Esta página está vazia."}</p>}
      </div>
      {result && (page > 1 || result.hasNextPage) && <nav aria-label="Páginas da lixeira" className={styles.actions}>
        {page > 1 && <Link href={`/admin/documentos/lixeira?pagina=${page - 1}`} className={admin.button}>Anterior</Link>}
        {result.hasNextPage && <Link href={`/admin/documentos/lixeira?pagina=${page + 1}`} className={admin.button}>Próxima</Link>}
      </nav>}
    </div>
  </AdminShell>;
}
