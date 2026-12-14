import type { Metadata } from "next";
import AdminEditorialCalendar from "@/components/admin/studio/AdminEditorialCalendar";

export const metadata: Metadata = {
  title: "Calendário · izibizi",
  robots: { index: false, follow: false },
};

export default function AdminCalendarioPage() {
  return <AdminEditorialCalendar />;
}
