import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

/** Pelo caminho real: com o pnpm, o do atalho incluiria os 77 MB duas vezes. */
function coverBrowserFiles(): string[] {
  const dir = path.join(process.cwd(), "node_modules", "@sparticuz", "chromium");
  return existsSync(dir) ? [`./${path.relative(process.cwd(), realpathSync(dir))}/bin/**`, "./assets/fontes-capas/*.ttf"] : [];
}

/** Muda quando o código que desenha as artes muda: as capas guardadas em imagem são geradas de novo. */
function coverVersion(): string {
  const dir = path.join(process.cwd(), "components", "social");
  if (!existsSync(dir)) return "dev"; // só acontece fora do build, que já gravou o valor no código
  const hash = createHash("sha256");
  for (const name of readdirSync(dir).sort()) hash.update(name).update(readFileSync(path.join(dir, name)));
  return hash.digest("hex").slice(0, 10);
}

const nextConfig = (): NextConfig => ({
  pageExtensions: ["tsx", "ts", "jsx", "js"],
  env: { COVER_VERSION: coverVersion() },
  // O navegador que gera as capas vem comprimido dentro do pacote, e o rastreamento não o encontra sozinho.
  outputFileTracingIncludes: { "/api/capas": coverBrowserFiles(), "/api/capas-teste": coverBrowserFiles() },
  experimental: { globalNotFound: true, proxyClientMaxBodySize: "300mb" },
  turbopack: {
    root: process.cwd(),
  },
  async headers() {
    const policy = [
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
      "form-action 'self'",
      ...(process.env.NODE_ENV === "production" ? ["upgrade-insecure-requests"] : []),
    ].join("; ");
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: policy },
        ],
      },
    ];
  },
  images: {
    contentDispositionType: "inline",
    contentSecurityPolicy: "default-src 'none'; script-src 'none'; sandbox;",
    dangerouslyAllowSVG: false,
    dangerouslyAllowLocalIP: false,
    maximumRedirects: 0,
    minimumCacheTTL: process.env.NODE_ENV === "development" ? 0 : 60,
  },
});

export default nextConfig;
