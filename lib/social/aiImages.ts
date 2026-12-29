import sharp from "sharp";
import type { RuntimeEnv } from "@/lib/admin/apiKeys";
import { imagePrompt, makeImage, type ImageInput, type ImageProvider, type MadeImage } from "@/lib/ai/images";
import { uploadSocialMedia } from "./media";

export type SavedImage = { url: string; width?: number; height?: number; provider: ImageProvider; model: string; costUsd?: number; opaque?: boolean };

/** Tira a sobra transparente em volta do objeto, para ele entrar na página do tamanho certo. */
export async function trimObject(bytes: Buffer): Promise<{ bytes: Buffer; opaque: boolean }> {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = info.width, top = info.height, right = -1, bottom = -1, clear = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3]! < 16) { clear++; continue; }
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  const opaque = clear < info.width * info.height * 0.02;
  if (opaque || right < left) return { bytes, opaque };
  return { bytes: await sharp(bytes).extract({ left, top, width: right - left + 1, height: bottom - top + 1 }).webp({ quality: 92 }).toBuffer(), opaque: false };
}

/** Guarda a imagem criada em Fotos, no espaço, e devolve o endereço definitivo. */
export async function saveMadeImage(ws: string, image: MadeImage, name: string, transparent = false): Promise<SavedImage> {
  const cut = transparent ? await trimObject(image.bytes) : { bytes: image.bytes, opaque: undefined };
  const clean = name.trim().split(/\s+/).slice(0, 6).join(" ") || "imagem";
  const file = new File([new Uint8Array(cut.bytes)], `${clean}.webp`, { type: "image/webp" });
  const saved = await uploadSocialMedia(ws, file, transparent ? "objetos-ia" : "ia");
  return { url: saved.url, width: saved.width, height: saved.height, provider: image.provider, model: image.model, costUsd: image.costUsd, opaque: cut.opaque };
}

export async function createImage(ws: string, env: RuntimeEnv, input: ImageInput, opts: { provider?: ImageProvider; timeoutMs?: number } = {}): Promise<SavedImage> {
  const image = await makeImage(env, { ...input, prompt: imagePrompt(input.prompt, input.transparent) }, opts);
  return saveMadeImage(ws, image, input.prompt, input.transparent);
}
