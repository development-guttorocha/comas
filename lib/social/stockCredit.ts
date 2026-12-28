/** Links para o Unsplash levam a origem do acesso, como pedem as regras da API. */
export function unsplashLink(raw: string | undefined): string {
  try {
    const url = new URL(raw || "https://unsplash.com");
    url.searchParams.set("utm_source", "izibizi");
    url.searchParams.set("utm_medium", "referral");
    return url.toString();
  } catch {
    return unsplashLink(undefined);
  }
}

/** Foto servida pelo Unsplash: fica no endereço original, nunca é copiada para a biblioteca do espaço. */
export function isUnsplashImageUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && (url.hostname === "images.unsplash.com" || url.hostname === "plus.unsplash.com");
  } catch {
    return false;
  }
}

/** O aviso leva a chave do espaço, então só pode ir para o endereço de download da própria API. */
export function isUnsplashDownloadLocation(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.origin === "https://api.unsplash.com" && !url.username && !url.password && /^\/photos\/[\w-]+\/download$/.test(url.pathname);
  } catch {
    return false;
  }
}
