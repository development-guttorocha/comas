import type { Metadata } from "next";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { NewDocumentButton, RetryDocumentButton, TrashDocumentButton } from "@/components/admin/documents/DocumentActions";
import admin from "@/components/admin/admin.module.css";
import styles from "@/components/admin/documents/documents.module.css";
import { requireSocialSession } from "@/lib/social/auth";
import { listDocuments } from "@/lib/documents/store";

export const metadata: Metadata = {
  title: "Documentos · Comas",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Sao_Paulo" });

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ pagina?: string | string[] }> }) {
  await requireSocialSession("/admin/documentos");
  const { pagina } = await searchParams;
  const page = typeof pagina === "string" && /^\d{1,6}$/.test(pagina) ? Math.max(1, Number(pagina)) : 1;
  const result = await listDocuments(page).catch(() => null);

  return (
    <AdminShell crumbs={[{ label: "Documentos" }]}>
      <div className={styles.workspace}>
        <header className={styles.editorHeader}>
          <h1 className={admin.title}>Documentos</h1>
          {result && <div className={styles.actions}>
            <Link href="/admin/documentos/lixeira" className={admin.button}>Lixeira</Link>
            <NewDocumentButton />
          </div>}
        </header>
        <div className={styles.paper}>
          {!result ? (
            <div className={styles.empty}>
              <p role="alert">Não foi possível carregar os documentos.</p>
              <RetryDocumentButton />
            </div>
          ) : result.documents.length ? (
            <ul className={styles.list}>
              {result.documents.map(doc => (
                <li key={doc.id}>
                  <div className={styles.documentRow}>
                    <Link href={`/admin/documentos/${doc.id}`} prefetch={false} className={styles.row}>
                      <span>{doc.title}</span>
                      <time dateTime={doc.updatedAt}>{dateFormat.format(new Date(doc.updatedAt))}</time>
                    </Link>
                    <TrashDocumentButton id={doc.id} title={doc.title} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>{page === 1 ? "Seus documentos aparecerão aqui." : "Esta página está vazia."}</p>
          )}
        </div>
        {result && (page > 1 || result.hasNextPage) && (
          <nav aria-label="Páginas de documentos" className={styles.actions}>
            {page > 1 && <Link href={`/admin/documentos?pagina=${page - 1}`} className={admin.button}>Anterior</Link>}
            {result.hasNextPage && <Link href={`/admin/documentos?pagina=${page + 1}`} className={admin.button}>Próxima</Link>}
          </nav>
        )}
      </div>
    </AdminShell>
  );
}
