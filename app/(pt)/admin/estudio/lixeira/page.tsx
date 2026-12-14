import type { Metadata } from "next";
import AdminStudioTrash from "@/components/admin/studio/AdminStudioTrash";
import { requireSocialSession } from "@/lib/social/auth";

export const metadata: Metadata = {
  title: "Lixeira · izibizi",
  robots: { index: false, follow: false },
};

export default async function AdminStudioTrashPage() {
  await requireSocialSession("/admin/estudio/lixeira");
  return <AdminStudioTrash />;
}
