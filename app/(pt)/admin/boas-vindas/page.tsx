import type { Metadata } from "next";
import BrandStart from "@/components/admin/brand/BrandStart";
import { requireSocialSession } from "@/lib/social/auth";

export const metadata: Metadata = {
  title: "Montar minha marca · Admin · izibizi",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminWelcomePage() {
  await requireSocialSession("/admin/boas-vindas");
  return <BrandStart />;
}
