import type { Metadata } from "next";
import BrandStart from "@/components/admin/brand/BrandStart";
import { requireSocialSession } from "@/lib/social/auth";
import { sanitizeOnboardingReturnTo } from "@/lib/social/onboardingDraft";

export const metadata: Metadata = {
  title: "Montar minha marca · Admin · izibizi",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminWelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; resume?: string }>;
}) {
  const params = await searchParams;
  const returnTo = sanitizeOnboardingReturnTo(params.returnTo);
  const resume = params.resume === "1";
  const query = new URLSearchParams();
  if (returnTo !== "/admin/inicio") query.set("returnTo", returnTo);
  if (resume) query.set("resume", "1");
  const currentPath = query.toString() ? `/admin/boas-vindas?${query.toString()}` : "/admin/boas-vindas";
  const session = await requireSocialSession(currentPath);

  return (
    <BrandStart
      accountEmail={session.email ?? ""}
      workspaceId={session.workspace?.id ?? ""}
      workspaceName={session.workspace?.name ?? ""}
      returnTo={returnTo}
      resume={resume}
    />
  );
}
