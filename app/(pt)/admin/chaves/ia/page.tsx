import type { Metadata } from "next";
import AiConnectPage from "@/components/admin/connect/AiConnectPage";
import { requireSocialSession } from "@/lib/social/auth";

export const metadata: Metadata = {
  title: "Conectar IA · Admin · izibizi",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminAiConnectPage() {
  const session = await requireSocialSession("/admin/chaves/ia");
  return <AiConnectPage owner={session.role === "owner"} />;
}
