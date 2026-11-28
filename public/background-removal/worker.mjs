import { applyAlpha, imageTensor, IMAGE_TYPES, MAX_FILE_BYTES, MAX_PIXELS, MODEL_SIZE, normalizeMask } from "./mask.mjs";

const assets = new URL("./assets-v1/", import.meta.url);
let engine;

async function loadEngine() {
  try {
    const ort = await import(new URL("ort.wasm.min.mjs", assets).href);
    // The worker already isolates inference. One WASM thread also works without COOP/COEP.
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = assets.href;
    const session = await ort.InferenceSession.create(new URL("u2netp.onnx", assets).href, {
      executionProviders: ["wasm"],
    });
    return { ort, session };
  } catch {
    throw new Error("O modelo local está indisponível ou o navegador não conseguiu iniciar o processamento.");
  }
}

async function cutout(file) {
  if (!(file instanceof File) || !IMAGE_TYPES.includes(file.type) || !file.size || file.size > MAX_FILE_BYTES) {
    throw new Error("Escolha uma foto PNG, JPEG ou WebP de até 10 MB.");
  }
  if (typeof OffscreenCanvas === "undefined" || typeof createImageBitmap !== "function") {
    throw new Error("Este navegador não tem suporte ao processamento local de imagens.");
  }
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error("Não consegui abrir esta foto."); });
  try {
    const { width, height } = bitmap;
    if (width * height > MAX_PIXELS || Math.max(width, height) > 8192) throw new Error("Escolha uma foto de até 6 megapixels.");
    self.postMessage({ status: "preparing" });
    engine ??= loadEngine().catch(error => {
      engine = undefined;
      throw error;
    });
    const { ort, session } = await engine;
    self.postMessage({ status: "processing" });

    const sample = new OffscreenCanvas(MODEL_SIZE, MODEL_SIZE).getContext("2d", { willReadFrequently: true });
    sample.imageSmoothingQuality = "high";
    sample.drawImage(bitmap, 0, 0, MODEL_SIZE, MODEL_SIZE);
    const tensor = new ort.Tensor("float32", imageTensor(sample.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data), [1, 3, MODEL_SIZE, MODEL_SIZE]);
    const output = session.outputNames[0];
    const outputs = await session.run({ [session.inputNames[0]]: tensor }, [output]);
    const prediction = outputs[output];
    const mask = normalizeMask(prediction.data, MODEL_SIZE, MODEL_SIZE);

    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0);
    const rgba = context.getImageData(0, 0, width, height);
    applyAlpha(rgba.data, width, height, mask, MODEL_SIZE, MODEL_SIZE);
    context.putImageData(rgba, 0, 0);
    return await canvas.convertToBlob({ type: "image/png" });
  } finally {
    bitmap.close();
  }
}

self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ status: "done", png: await cutout(data) });
  } catch (error) {
    self.postMessage({ status: "error", message: error instanceof Error ? error.message : "Não consegui remover o fundo." });
  }
};
