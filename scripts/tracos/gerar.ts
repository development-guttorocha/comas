/**
 * Traços das fotos da biblioteca (`content/social/tracos.json`).
 *
 * Lê, para cada foto, duas máscaras na pasta passada como argumento: `<nome>.l.png` (peças de roupa: 1 em cima,
 * 2 embaixo, 3 inteira) e `<nome>.a.png` (pessoa ou objeto principal). As máscaras saem de modelos de recorte
 * rodados fora do repositório; só os traços entram aqui.
 *
 *   npx tsx scripts/tracos/gerar.ts <pasta das máscaras>
 */
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { traceMask, type Mask } from "../../lib/social/contour";
import type { PhotoTrace } from "../../lib/social/photoTrace";

const ROOT = process.cwd(), LIB = path.join(ROOT, "public/studio-resources");
const W = 420;
async function channel(file: string, h: number, kernel: "nearest" | "cubic") {
  return new Uint8Array(await sharp(file).resize(W, h, { fit: "fill", kernel }).extractChannel(0).raw().toBuffer());
}

async function main() {
  const masks = process.argv[2];
  if (!masks) throw new Error("Passe a pasta das máscaras.");
  const out: Record<string, PhotoTrace> = {};
  for (const folder of ["photos", "recortes"]) for (const file of readdirSync(path.join(LIB, folder)).sort()) {
    const name = file.replace(/\.webp$/, "");
    if (!existsSync(path.join(masks, `${name}.a.png`))) continue;
    const { width, height } = await sharp(path.join(LIB, folder, file)).metadata();
    const h = Math.round((W * height) / width);
    const labels = await channel(path.join(masks, `${name}.l.png`), h, "nearest"), alpha = await channel(path.join(masks, `${name}.a.png`), h, "cubic");
    const mask = (test: (i: number) => boolean): Mask => ({ w: W, h, on: Uint8Array.from(labels, (_, i) => (test(i) ? 1 : 0)) });
    const flat = (m: Mask, most: number) => traceMask(m, { most, least: 0.012 }).map(s => s.flatMap(p => [p.x, p.y]));
    // Roupa primeiro; o contorno da pessoa ou do objeto fica por último, para quem quiser a volta inteira.
    const groups = [1, 2, 3].map(v => flat(mask(i => labels[i] === v && alpha[i]! > 110), 2)).filter(g => g.length);
    const whole = flat(mask(i => alpha[i]! > 128), 2);
    if (whole.length) groups.push(whole);
    if (groups.length) out[name] = { r: Math.round((width / height) * 1000) / 1000, groups };
  }
  // A máscara da roda-gigante sai furada: a volta dela é desenhada à mão.
  if (out["cena-idiomas-5"]) out["cena-idiomas-5"]!.groups = [[[707, 215, 796, 240, 854, 292, 892, 350, 893, 415, 847, 472, 782, 519, 694, 546, 599, 540, 509, 519, 437, 476, 406, 415, 398, 351, 428, 289, 498, 246, 582, 215, 678, 209]]];
  writeFileSync(path.join(ROOT, "content/social/tracos.json"), `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n}\n`);
  console.log(`${Object.keys(out).length} fotos com traço`);
}
void main();
