import type { Metadata } from "next";
import ImportEditableLayout from "@/components/admin/studio/ImportEditableLayout";
import { requireSocialSession } from "@/lib/social/auth";

export const metadata: Metadata = {
  title: "Importar layout editável · izibizi",
  robots: { index: false, follow: false },
};

export default async function ImportEditableLayoutPage() {
  await requireSocialSession("/admin/estudio/importar-layout");
  return <ImportEditableLayout />;
}
