import { NextResponse, type NextRequest } from "next/server";
import { readForm, UploadError } from "@/lib/admin/form";
import { kindOf, readZip, unescapeXml } from "@/lib/material/extract";
import { getSocialSession } from "@/lib/social/auth";
import { sameOrigin } from "@/lib/translations/auth";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };
const MAX_MB = 12;

function tidyText(input: string): string {
  return input
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractPptxText(buf: Buffer): { segments: Array<{ where: string; text: string }> } {
  const zip = readZip(buf);
  const slideNames = [...zip.keys()]
    .filter(k => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => Number(a.match(/\d+/)?.[0] ?? 0) - Number(b.match(/\d+/)?.[0] ?? 0));

  const segments: Array<{ where: string; text: string }> = [];
  for (const name of slideNames) {
    const num = name.match(/\d+/)?.[0] ?? "";
    const xml = zip.get(name)?.().toString("utf8") ?? "";
    const text = tidyText(
      [...xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)]
        .map(p =>
          p[1]!
            .replace(/<a:br\b[^>]*\/>/g, "\n")
            .match(/<a:t>[\s\S]*?<\/a:t>|\n/g)
            ?.map(t => (t === "\n" ? "\n" : unescapeXml(t.slice(5, -6))))
            .join("") ?? "",
        )
        .filter(line => line.trim())
        .join("\n"),
    );
    if (text) segments.push({ where: `Slide ${num}`, text });
  }
  return { segments };
}

function extractDocxText(buf: Buffer): { segments: Array<{ where: string; text: string }> } {
  const zip = readZip(buf);
  const xml = zip.get("word/document.xml")?.().toString("utf8") ?? "";
  if (!xml) throw new Error("Documento Word inválido ou vazio.");
  const paragraphs = [...xml.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)]
    .map(p =>
      tidyText(
        p[1]!
          .replace(/<w:br\b[^>]*\/>/g, "\n")
          .replace(/<w:tab\b[^>]*\/>/g, " ")
          .match(/<w:t\b[^>]*>[\s\S]*?<\/w:t>|\n/g)
          ?.map(t => (t === "\n" ? "\n" : unescapeXml(t.replace(/^<w:t\b[^>]*>|<\/w:t>$/g, ""))))
          .join("") ?? "",
      ),
    )
    .filter(Boolean);

  return {
    segments: paragraphs.length ? [{ where: "Documento", text: paragraphs.join("\n\n") }] : [],
  };
}

/**
 * Pure-Node cloud-safe repertoire extractor for .pptx, .docx, .txt, and .md files.
 * Returns structured text ready to seed a Studio carousel or Document.
 */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers });
  }
  if (!(await getSocialSession()).authenticated) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers });
  }

  let form: FormData;
  try {
    form = await readForm(request, { maxMb: MAX_MB });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Arquivo inválido ou maior que 12 MB." },
      { status: err instanceof UploadError ? err.status : 400, headers },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File) || !file.size) {
    return NextResponse.json({ error: "Envie um arquivo .docx, .pptx, .txt ou .md." }, { status: 400, headers });
  }

  const kind = kindOf(file.name, file.type);
  if (!kind || (kind !== "pptx" && kind !== "docx" && kind !== "text")) {
    return NextResponse.json(
      { error: "Formato suportado: .docx (Word), .pptx (PowerPoint), .txt ou .md." },
      { status: 400, headers },
    );
  }

  try {
    const buf = Buffer.from(await file.arrayBuffer());
    let segments: Array<{ where: string; text: string }> = [];
    if (kind === "pptx") {
      segments = extractPptxText(buf).segments;
    } else if (kind === "docx") {
      segments = extractDocxText(buf).segments;
    } else {
      const txt = tidyText(buf.toString("utf8"));
      if (txt) segments = [{ where: file.name, text: txt }];
    }

    const combined = segments
      .map(s => (segments.length > 1 ? `[${s.where}]\n${s.text}` : s.text))
      .join("\n\n")
      .slice(0, 12_000);

    if (!combined) {
      return NextResponse.json({ error: "Não encontramos texto legível nesse arquivo." }, { status: 422, headers });
    }

    return NextResponse.json({
      filename: file.name,
      kind,
      segmentsCount: segments.length,
      text: combined,
    }, { headers });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Não foi possível ler o arquivo." },
      { status: 422, headers },
    );
  }
}
