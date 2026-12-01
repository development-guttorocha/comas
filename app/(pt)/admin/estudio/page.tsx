import { Suspense } from "react";
import type { Metadata } from "next";
import AdminStudioList from "@/components/admin/studio/AdminStudioList";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Meus posts · Dot Comas",
  robots: { index: false, follow: false },
};

export default function AdminEstudioPage() {
  return (
    <Suspense fallback={null}>
      <AdminStudioList />
    </Suspense>
  );
}
