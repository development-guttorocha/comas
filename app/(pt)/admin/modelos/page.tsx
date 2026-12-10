import type { Metadata } from "next";
import AdminTemplatePacks from "@/components/admin/studio/AdminTemplatePacks";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Modelos · Dot Comas",
  robots: { index: false, follow: false },
};

export default function AdminModelosPage() {
  return <AdminTemplatePacks />;
}
