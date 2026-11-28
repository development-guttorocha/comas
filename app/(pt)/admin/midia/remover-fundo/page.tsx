import type { Metadata } from "next";
import BackgroundRemoval from "@/components/admin/BackgroundRemoval";
import { requireSocialSession } from "@/lib/social/auth";

export const metadata: Metadata = {
  title: "Remover fundo · Admin · Comas",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function BackgroundRemovalPage() {
  await requireSocialSession("/admin/midia/remover-fundo");
  return <BackgroundRemoval />;
}
