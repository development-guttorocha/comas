import type { Metadata } from "next";
import AdminSiteList from "@/components/admin/site/AdminSiteList";

export const metadata: Metadata = {
  title: "Site · Dot Comas",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function AdminSitePage() {
  return <AdminSiteList />;
}
