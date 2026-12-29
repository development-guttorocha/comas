/**
 * Põe na biblioteca do editor todo objeto que está no projeto, sem cadastro à mão:
 *   1. cada .webp com fundo transparente em public/studio-resources/<pasta>/;
 *   2. cada peça que um modelo usa e que ainda não aparece solta no painel Elementos.
 * Grava content/social/biblioteca.json. Roda sozinho em `npm run dev`, `npm test` e `npm run build`;
 * à mão: `npm run biblioteca`. Nome em português é opcional: content/social/biblioteca-nomes.json.
 */
import { existsSync, promises as fs, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const RESOURCES = path.join(ROOT, "public/studio-resources");
const CONTENT = path.join(ROOT, "content/social");
/** Têm aba própria (icons, photos, illustrations) ou são máscara e luz que só funcionam dentro de uma forma. */
const SKIP = new Set(["icons", "photos", "illustrations", "reticula", "xilogravura", "impressao", "luz", "frente"]);
/** Recortes de fotos do Pexels e do Unsplash: a licença vale para a arte pronta, não para a foto oferecida solta. */
const LICENSED = new Set((JSON.parse(readFileSync(path.join(CONTENT, "recortes.json"), "utf8")) as { id: string }[]).map(c => `recortes/${c.id}`));

/** Nome, palavras de busca e, nas peças de texto, a frase de exemplo. */
type Name = [label: string, keywords: string, sample?: string];
type Names = { pastas: Record<string, string>; imagens: Record<string, Name>; pecas: Record<string, Name> };
type Scan = { folder: string; id: string; width: number; height: number };

const lines = (rows: unknown[]) => rows.map(r => `    ${JSON.stringify(r)}`).join(",\n");
/** "letra-a" vira "Letra A". */
const humanize = (id: string) => {
  const text = id.replace(/[-_:]+/g, " ").replace(/ (\p{L})$/u, (_, l: string) => ` ${l.toUpperCase()}`);
  return text.charAt(0).toUpperCase() + text.slice(1);
};
async function save(file: string, body: string) {
  const old = existsSync(file) ? await fs.readFile(file, "utf8") : "";
  if (old !== body) await fs.writeFile(file, body);
}

/** Objeto separado do fundo: tem transparência de verdade, não só canto arredondado. */
async function isCutOut(file: string): Promise<{ ok: boolean; width: number; height: number }> {
  const image = sharp(file);
  const { width = 0, height = 0, hasAlpha } = await image.metadata();
  if (!hasAlpha) return { ok: false, width, height };
  const alpha = await image.extractChannel("alpha").resize(64, 64, { fit: "fill" }).raw().toBuffer();
  const clear = alpha.reduce((n, v) => n + (v < 16 ? 1 : 0), 0) / alpha.length;
  return { ok: clear > 0.012 && clear < 0.995, width, height };
}

async function scanFolders(): Promise<{ found: Scan[]; opaque: string[] }> {
  const folders = (await fs.readdir(RESOURCES, { withFileTypes: true })).filter(d => d.isDirectory() && !SKIP.has(d.name)).map(d => d.name).sort();
  const files = (await Promise.all(folders.map(async folder =>
    (await fs.readdir(path.join(RESOURCES, folder))).filter(f => f.endsWith(".webp")).map(f => ({ folder, id: f.slice(0, -5) }))))).flat()
    .filter(f => !LICENSED.has(`${f.folder}/${f.id}`));
  const found: Scan[] = [];
  const opaque: string[] = [];
  for (const f of files.sort((a, b) => `${a.folder}/${a.id}`.localeCompare(`${b.folder}/${b.id}`, "pt-BR", { numeric: true }))) {
    const { ok, width, height } = await isCutOut(path.join(RESOURCES, f.folder, `${f.id}.webp`));
    if (ok) found.push({ ...f, width, height });
    else opaque.push(`${f.folder}/${f.id}`);
  }
  return { found, opaque };
}

async function main() {
  const names = JSON.parse(await fs.readFile(path.join(CONTENT, "biblioteca-nomes.json"), "utf8")) as Names;
  const { found, opaque } = await scanFolders();
  // As medidas das cenas alimentam os modelos, então precisam estar prontas antes de eles serem lidos.
  const scenes = found.filter(f => f.folder === "ideias").sort((a, b) => (a.id < b.id ? -1 : 1));
  await save(path.join(CONTENT, "cenas-3d.json"), `{\n${scenes.map(s => `  "${s.id}": [${s.width}, ${s.height}]`).join(",\n")}\n}\n`);

  const [{ NICHE_OBJECTS }, { SCENE_RESOURCES }, { scanTemplates }] = await Promise.all([
    import("../../lib/social/nicheObjects"), import("../../lib/social/sceneResources"), import("../../lib/social/libraryScan"),
  ]);
  const known = new Map<string, Name>([
    ...NICHE_OBJECTS.map(o => [`objetos/${o.id}`, [o.label, o.keywords]] as [string, Name]),
    ...SCENE_RESOURCES.filter(s => s.label !== s.id).map(s => [`ideias/${s.id}`, [s.label, s.keywords]] as [string, Name]),
  ]);
  const unnamed: string[] = [];
  const nameOf = (key: string, id: string, own: Record<string, Name>): Name => {
    const name = own[key] ?? known.get(key);
    if (!name) unnamed.push(key);
    return name ?? [humanize(id), id.replace(/[-_:]+/g, " ")];
  };

  const images = found.map(f => {
    const [label, keywords] = nameOf(`${f.folder}/${f.id}`, f.id, names.imagens);
    return { folder: f.folder, id: f.id, label, keywords, width: f.width, height: f.height };
  });
  const scan = scanTemplates();
  const pieces = scan.pieces.map(({ key, el }) => {
    const [label, keywords, sample] = nameOf(key, key, names.pecas);
    return { id: key, label, keywords, el: el.type === "text" && sample ? { ...el, text: sample } : el };
  });
  const groups = Object.fromEntries([...new Set(images.map(i => i.folder))].map(f => [f, names.pastas[f] ?? humanize(f)]));
  await save(path.join(CONTENT, "biblioteca.json"), `{\n  "groups": ${JSON.stringify(groups)},\n  "images": [\n${lines(images)}\n  ],\n  "pieces": [\n${lines(pieces)}\n  ]\n}\n`);

  console.log(`Biblioteca: ${images.length} imagens e ${pieces.length} peças dos modelos.`);
  if (unnamed.length) console.log(`  Com nome tirado do arquivo (para trocar: content/social/biblioteca-nomes.json): ${unnamed.join(", ")}`);
  if (opaque.length) console.log(`  Fora, porque o fundo não está separado: ${opaque.join(", ")}`);
}

main().catch(error => {
  console.error("Não consegui atualizar a biblioteca de objetos:", error);
  // No build vale o índice que já está no repositório: um arquivo ruim não derruba a publicação.
  if (!process.argv.includes("--build")) process.exitCode = 1;
});
