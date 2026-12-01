import type { Metadata } from "next";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { NewDocumentButton, RetryDocumentButton } from "@/components/admin/documents/DocumentActions";
import DocumentListClient from "@/components/admin/documents/DocumentListClient";
import admin from "@/components/admin/admin.module.css";
import styles from "@/components/admin/documents/documents.module.css";
import { requireSocialSession } from "@/lib/social/auth";
import { listDocuments } from "@/lib/documents/store";

export const metadata: Metadata = {
  title: "Documentos · Dot Comas",
  robots: { index: false, follow: false },
};

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ pagina?: string | string[] }> }) {
  await requireSocialSession("/admin/documentos");
  const { pagina } = await searchParams;
  const page = typeof pagina === "string" && /^\d{1,6}$/.test(pagina) ? Math.max(1, Number(pagina)) : 1;
  const result = await listDocuments(page).catch(() => null);

  return (
    <AdminShell
      crumbs={[{ label: "Documentos" }]}
      actions={
        result ? (
          <>
            <Link href="/admin/documentos/lixeira" className={admin.button}>Lixeira</Link>
            <NewDocumentButton />
          </>
        ) : undefined
      }
    >
      <div className={styles.workspace}>
        <header className={styles.editorHeader}>
          <h1 className={admin.title}>Documentos</h1>
          {result ? (
            <div className={styles.actions}>
              <Link href="/admin/documentos/lixeira" className={admin.button}>Lixeira</Link>
              <NewDocumentButton />
            </div>
          ) : null}
        </header>

        {!result ? (
          <div className={styles.paper}>
            <div className={styles.empty}>
              <p role="alert">Não foi possível carregar os documentos.</p>
              <RetryDocumentButton />
            </div>
          </div>
        ) : (
          <DocumentListClient documents={result.documents} page={page} />
        )}

        {result && (page > 1 || result.hasNextPage) ? (
          <nav aria-label="Páginas de documentos" className={styles.actions}>
            {page > 1 ? <Link href={`/admin/documentos?pagina=${page - 1}`} className={admin.button}>Anterior</Link> : null}
            {result.hasNextPage ? <Link href={`/admin/documentos?pagina=${page + 1}`} className={admin.button}>Próxima</Link> : null}
          </nav>
        ) : null}
      </div>
    </AdminShell>
  );
}
