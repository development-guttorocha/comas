import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { resolveRequestSiteOrigin } from "@/lib/seo";

export const dynamic = "force-dynamic";

const AI_CRAWLERS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai",
  "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot", "Meta-ExternalAgent", "Bytespider", "Amazonbot", "DuckAssistBot", "MistralAI-User",
];
const PRIVATE = ["/admin", "/api/"];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = resolveRequestSiteOrigin(await headers());
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
