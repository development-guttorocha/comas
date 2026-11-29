import { adminJson } from "@/lib/admin/guard";
import { DOCUMENT_BODY_LIMIT, isDocumentId, parseDocumentWrite } from "@/lib/documents/model";
import { writeDocument } from "@/lib/documents/store";
import { isSocialAuthenticated } from "@/lib/social/auth";
import { sameOrigin } from "@/lib/translations/auth";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSocialAuthenticated())) return adminJson({ error: "Entre novamente para salvar o documento." }, 401);
  if (!sameOrigin(request)) return adminJson({ error: "Origem inválida." }, 403);
  const { id } = await params;
  if (!isDocumentId(id)) return adminJson({ error: "Documento inválido." }, 400);

  const raw = await request.arrayBuffer().catch(() => null);
  if (!raw) return adminJson({ error: "Não foi possível ler o documento enviado." }, 400);
  if (raw.byteLength > DOCUMENT_BODY_LIMIT) {
    return adminJson({ error: "O documento ultrapassa 3 MB. Remova ou reduza algumas imagens." }, 413);
  }

  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return adminJson({ error: "O documento enviado é inválido." }, 400);
  }
  const write = parseDocumentWrite(data);
  if (!write) return adminJson({ error: "Confira o título, os links e os formatos de imagem do documento." }, 400);

  try {
    const result = await writeDocument(id, write);
    if (result === "missing") return adminJson({ error: "Este documento está indisponível." }, 404);
    if (result === "conflict") return adminJson({ error: "O documento foi salvo em outra sessão. Reabra a versão salva para revisar suas alterações." }, 409);
    return adminJson({ revision: write.revision });
  } catch (error) {
    console.error("[documents] Falha na gravação", error);
    return adminJson({ error: "Não foi possível salvar agora. Tente novamente." }, 503);
  }
}
