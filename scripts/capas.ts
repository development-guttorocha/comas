import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";

/**
 * Gera na publicação as capas dos modelos que ainda não estão guardadas, para ninguém esperar por elas na
 * primeira visita. Roda depois do `next build`, com o próprio site recém-montado, e nunca derruba a publicação:
 * o que não couber no tempo é gerado pela rota `/api/capas` ou na publicação seguinte.
 */
const BUDGET = (Number(process.env.COVER_BUDGET_SECONDS) || 240) * 1000;

const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as { port: number };
    probe.close(() => resolve(port));
  });
});

async function main() {
  // A mesma versão que o build gravou no site: sem ela, as capas iriam para uma pasta que ninguém lê.
  const built = JSON.parse(readFileSync(path.join(".next", "required-server-files.json"), "utf8")) as { config: { env: Record<string, string> } };
  process.env.COVER_VERSION = built.config.env.COVER_VERSION;
  process.env.COVER_PARALLEL ??= "4";
  const { getSupabaseConfig } = await import("../lib/supabase");
  const { canRenderCovers, fillCovers } = await import("../lib/social/coverRender");
  if (process.env.VERCEL_ENV !== "preview" && !getSupabaseConfig() || !canRenderCovers()) return console.log("Capas: sem armazenamento ou navegador neste ambiente, nada a gerar.");

  const { ORIGINAL_NICHE, templateCoverArt } = await import("../lib/social/coverArt");
  const { ALL_NICHES } = await import("../lib/social/niches");
  const { STARTER_TEMPLATES } = await import("../lib/social/starterTemplates");
  const arts = (niche: string) => STARTER_TEMPLATES.flatMap(t => templateCoverArt(t.id, niche, null) ?? []);
  // Primeiro o que todo espaço novo vê.
  const [first, ...rest] = ALL_NICHES.map(n => n.id);

  const started = Date.now();
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.join("node_modules", "next", "dist", "bin", "next"), "start", "-p", String(port), "-H", "127.0.0.1"], { stdio: ["ignore", "ignore", "inherit"] });
  try {
    for (let i = 0; !(await fetch(`${origin}/capa`).then(r => r.ok, () => false)); i++) {
      if (i > 60 || server.exitCode !== null) throw new Error("O site não respondeu para gerar as capas.");
      await new Promise(r => setTimeout(r, 500));
    }
    if (!getSupabaseConfig()) { const { fillCovers: f } = await import("../lib/social/coverRender"); console.log("TESTE", JSON.stringify(await f(arts(first!).slice(0, 40), origin, Date.now() + 90000)), Date.now() - started); return; }
    const { missing, done, failed } = await fillCovers([first!, ORIGINAL_NICHE, ...rest].flatMap(arts), origin, started + BUDGET);
    console.log(`Capas: ${missing} faltavam, ${done} geradas, ${failed} falharam, em ${Math.round((Date.now() - started) / 1000)} s.`);
  } finally {
    server.kill();
  }
}

main().catch(error => console.error("Capas: a publicação segue sem gerar as que faltam.", error)).finally(() => process.exit(0));
