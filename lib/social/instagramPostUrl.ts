export function instagramPostUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const match = /^https:\/\/(?:www\.)?instagram\.com\/(p|reel|tv)\/([A-Za-z0-9_-]+)\/?(?:[?#].*)?$/i.exec(value.trim());
  return match ? `https://www.instagram.com/${match[1].toLowerCase()}/${match[2]}/` : "";
}
