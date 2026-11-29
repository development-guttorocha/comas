import AdminShell from "@/components/admin/AdminShell";
import styles from "@/components/admin/documents/documents.module.css";

export default function DocumentsLoading() {
  return (
    <AdminShell crumbs={[{ label: "Documentos" }]}>
      <div className={styles.workspace}>
        <p className={styles.loading} role="status">Carregando…</p>
      </div>
    </AdminShell>
  );
}
