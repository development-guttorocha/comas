import { traceMask } from "@/lib/social/contour";
import type { StrokePoint } from "@/lib/social/freehand";
import { groupStrokes, traceFor } from "@/lib/social/photoTrace";

type WorkerMessage = { status: "preparing" | "processing" } | { status: "done"; png: Blob } | { status: "error"; message: string };

/** Separa a pessoa ou o objeto do fundo com o mesmo motor do "Remover fundo", no próprio navegador. */
function cutout(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker("/background-removal/worker.mjs", { type: "module" });
    const stop = (after: () => void) => { clearTimeout(timer); worker.terminate(); after(); };
    const timer = setTimeout(() => stop(() => reject(new Error("O contorno demorou demais neste dispositivo."))), 90_000);
    worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.status === "done") stop(() => resolve(data.png));
      if (data.status === "error") stop(() => reject(new Error(data.message)));
    };
    worker.onerror = () => stop(() => reject(new Error("Este navegador não conseguiu achar o contorno.")));
    worker.postMessage(file);
  });
}

/** Contornos de uma foto. Na biblioteca eles já estão prontos; em foto enviada, a borda sai do recorte. */
export async function tracePhoto(src: string): Promise<{ r: number; groups: StrokePoint[][][] }> {
  const ready = traceFor(src);
  if (ready) return { r: ready.r, groups: ready.groups.map(groupStrokes) };
  const response = await fetch(src);
  if (!response.ok) throw new Error("Não consegui abrir esta foto.");
  const photo = await response.blob();
  let bitmap = await createImageBitmap(photo);
  const r = bitmap.width / bitmap.height, w = 420, h = Math.max(1, Math.round(w / r));
  const read = () => {
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const { data } = context.getImageData(0, 0, w, h);
    return Uint8Array.from({ length: w * h }, (_, i) => (data[i * 4 + 3]! > 128 ? 1 : 0));
  };
  let on = read();
  // Foto já sem fundo tem a borda na própria transparência.
  if (!on.includes(0)) {
    bitmap = await createImageBitmap(await cutout(new File([photo], "foto", { type: photo.type })));
    on = read();
  }
  const strokes = traceMask({ w, h, on }, { most: 3, least: 0.012 });
  if (!strokes.length) throw new Error("Não achei um contorno claro nesta foto. Tente uma com a pessoa ou o objeto mais destacado.");
  return { r, groups: [strokes] };
}
