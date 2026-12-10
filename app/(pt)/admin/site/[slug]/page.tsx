import type { Metadata } from "next";
import AdminSiteEditor from "@/components/admin/site/AdminSiteEditor";

export const metadata: Metadata = {
  title: "Editar página · Site · Dot Comas",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminSiteSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <AdminSiteEditor slug={slug} />;
}
