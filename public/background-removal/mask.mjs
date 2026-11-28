// Inference contract for the U²-Net-P ONNX export published by rembg.
export const MODEL_SIZE = 320;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PIXELS = 6_000_000;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function imageTensor(rgba) {
  const pixelCount = rgba.length / 4;
  const data = new Float32Array(pixelCount * 3);
  const mean = [0.485, 0.456, 0.406];
  const deviation = [0.229, 0.224, 0.225];
  let max = 1;
  for (let i = 0; i < rgba.length; i += 4) {
    max = Math.max(max, rgba[i], rgba[i + 1], rgba[i + 2]);
  }
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < pixelCount; i++) {
      data[c * pixelCount + i] = (rgba[i * 4 + c] / max - mean[c]) / deviation[c];
    }
  }
  return data;
}

export function normalizeMask(values, width, height) {
  if (values.length !== width * height || !values.length) throw new Error("Máscara com dimensões inválidas.");
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (!Number.isFinite(value)) throw new Error("Máscara com valores inválidos.");
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  if (max - min <= 1e-6) throw new Error("Não foi possível distinguir o assunto do fundo.");
  return Float32Array.from(values, value => (value - min) / (max - min));
}

function axisSamples(length, sourceLength) {
  return Array.from({ length }, (_, i) => {
    const position = Math.max(0, Math.min(sourceLength - 1, (i + 0.5) * sourceLength / length - 0.5));
    const low = Math.floor(position);
    return { low, high: Math.min(low + 1, sourceLength - 1), mix: position - low };
  });
}

export function applyAlpha(rgba, width, height, mask, maskWidth, maskHeight) {
  if (rgba.length !== width * height * 4 || mask.length !== maskWidth * maskHeight) {
    throw new Error("A máscara não corresponde à imagem.");
  }
  const columns = axisSamples(width, maskWidth);
  const rows = axisSamples(height, maskHeight);
  for (let y = 0; y < height; y++) {
    const row = rows[y];
    const top = row.low * maskWidth;
    const bottom = row.high * maskWidth;
    for (let x = 0; x < width; x++) {
      const { low, high, mix } = columns[x];
      const a = mask[top + low] * (1 - mix) + mask[top + high] * mix;
      const b = mask[bottom + low] * (1 - mix) + mask[bottom + high] * mix;
      const index = (y * width + x) * 4 + 3;
      rgba[index] = Math.round(rgba[index] * (a * (1 - row.mix) + b * row.mix));
    }
  }
  return rgba;
}
