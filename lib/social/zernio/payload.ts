export const ZERNIO_JPEG_QUALITY = 0.84;
export const ZERNIO_JPEG_FALLBACK_QUALITIES = [0.76, 0.68, 0.6] as const;

/**
 * Orçamento seguro para o multipart POST /api/social/zernio/schedules caber com folga
 * no limite de 4,5 MB das Functions da Vercel (descontando cabeçalhos, boundaries e legenda).
 */
export const ZERNIO_SAFE_UPLOAD_BYTES = 4 * 1024 * 1024;

export function formatPayloadMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export function totalBlobBytes(blobs: ReadonlyArray<{ size: number }>): number {
  return blobs.reduce((total, blob) => total + blob.size, 0);
}

export function formatPayloadTooLargeError(slideCount: number, totalBytes: number): string {
  const slidesLabel = slideCount === 1 ? "A imagem exportada somou" : `As ${slideCount} imagens exportadas somaram`;
  return `${slidesLabel} ${formatPayloadMb(totalBytes)} e ultrapassaram o limite de envio (413). Reduza a quantidade de páginas ou use fotos mais leves e tente novamente.`;
}

export type BudgetedExportResult<T extends { size: number }> = {
  blobs: T[];
  totalBytes: number;
  quality: number;
  fits: boolean;
};

/**
 * Mantém a qualidade inicial (0,84) sempre que o carrossel já couber no orçamento;
 * só reduz a qualidade progressivamente quando o total ultrapassar o limite seguro.
 */
export async function fitBlobsToBudget<T extends { size: number }>(
  initialBlobs: T[],
  reencode: (blob: T, quality: number) => Promise<T>,
  options: {
    budgetBytes?: number;
    initialQuality?: number;
    fallbackQualities?: readonly number[];
  } = {},
): Promise<BudgetedExportResult<T>> {
  const budgetBytes = options.budgetBytes ?? ZERNIO_SAFE_UPLOAD_BYTES;
  const initialQuality = options.initialQuality ?? ZERNIO_JPEG_QUALITY;
  const fallbackQualities = options.fallbackQualities ?? ZERNIO_JPEG_FALLBACK_QUALITIES;

  let current = initialBlobs;
  let totalBytes = totalBlobBytes(current);
  let quality = initialQuality;

  if (totalBytes <= budgetBytes) {
    return { blobs: current, totalBytes, quality, fits: true };
  }

  for (const nextQuality of fallbackQualities) {
    const candidate: T[] = [];
    for (const blob of initialBlobs) {
      candidate.push(await reencode(blob, nextQuality));
    }
    const candidateBytes = totalBlobBytes(candidate);
    if (candidateBytes < totalBytes) {
      current = candidate;
      totalBytes = candidateBytes;
      quality = nextQuality;
    }
    if (totalBytes <= budgetBytes) {
      return { blobs: current, totalBytes, quality, fits: true };
    }
  }

  return { blobs: current, totalBytes, quality, fits: totalBytes <= budgetBytes };
}
