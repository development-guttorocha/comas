import type { Metadata } from "next";
import { createHash } from "node:crypto";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { RetryDocumentButton } from "@/components/admin/documents/DocumentActions";
import DocumentWorkspace from "@/components/admin/documents/DocumentWorkspace";
import admin from "@/components/admin/admin.module.css";
import styles from "@/components/admin/documents/documents.module.css";
import { isDocumentId } from "@/lib/documents/model";
import { getDocument } from "@/lib/documents/store";
import { requireSocialSession, workspaceIdOf } from "@/lib/social/auth";

export const metadata: Metadata = {
  title: "Editar documento · izibizi",
  robots: { index: false, follow: false },
};

const listPath = "/admin/documentos";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSocialSession(isDocumentId(id) ? `${listPath}/${id}` : listPath);
  const doc = isDocumentId(id) ? await getDocument(workspaceIdOf(session), id).catch(() => undefined) : null;
  const accountKey = createHash("sha256").update(session.email!).digest("hex");

  return (
    <AdminShell crumbs={[{ label: "Documentos", href: listPath }, { label: "Editar documento" }]}>
      {doc ? (
        <DocumentWorkspace key={`${accountKey}:${doc.id}`} document={doc} accountKey={accountKey} />
      ) : (
        <div className={styles.workspace}>
          <h1 className={admin.title}>{doc === null ? "Documento indisponível" : "Não foi possível carregar o documento"}</h1>
          <div className={styles.actions}>
            {doc === undefined && <RetryDocumentButton />}
            <Link href={listPath} className={admin.button}>Voltar aos documentos</Link>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
