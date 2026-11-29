"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReelTrack } from "@/lib/reel/tracks";
import type { ReelDoc } from "@/lib/reel/types";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialPost, SocialTheme } from "@/lib/social/types";
import AdminShell from "./AdminShell";
import { Toast, useToast } from "./client";
import { CropProvider } from "./CropDialog";
import { MediaProvider } from "./MediaPicker";
import type { ReelProposal } from "./ReelStudio";
import MuapiGeneratorDialog from "./MuapiGeneratorDialog";
import Skeleton from "./Skeleton";
import { ImageIcon, PlayIcon, TrashIcon } from "./icons";
import styles from "./admin.module.css";

const ReelStudio = dynamic(() => import("./ReelStudio"), {
  ssr: false,
  loading: () => <Skeleton kind="text" label="Abrindo o estúdio de vídeo" />,
});

export default function AdminSocialReels({ id, tracks }: { id: string; tracks: ReelTrack[] }) {
  const router = useRouter();
  const [current, setCurrent] = useState<SocialPost | null | undefined>(undefined);
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [packaging, setPackaging] = useState(false);
  const [advancedUploading, setAdvancedUploading] = useState(false);
  // This is a workspace view preference only; switching modes never saves
  // a modified ReelDoc nor changes scene or music data.
  const [detailedMode, setDetailedMode] = useState(false);
  const [packageProgress, setPackageProgress] = useState("");
  const [proposal, setProposal] = useState<ReelProposal | null>(null);
  const [undo, setUndo] = useState<ReelDoc | null>(null);
  const [muapiKind, setMuapiKind] = useState<"image" | "video" | null>(null);
  const [lastMuapiVideo, setLastMuapiVideo] = useState<string>("");
  const { toast, show, clear } = useToast();

  useEffect(() => {
    fetch("/api/social/posts", { cache: "no-store" })
      .then(async r => {
        if (r.status === 401) {
          window.location.replace(`/admin/login?next=${encodeURIComponent(`/admin/reels/${id}`)}`);
          return null;
        }
        return r.json();
      })
      .then(data => {
        if (!data) return;
        const all = Array.isArray(data.posts) ? (data.posts as SocialPost[]) : [];
        const loadedTheme = (data.theme as SocialTheme | undefined) ?? DEFAULT_SOCIAL_THEME;
        if (data.theme) setTheme(loadedTheme);
        const found = all.find(p => p.id === id) ?? null;
        if (found && found.reel) {
          const handle = loadedTheme.handle || "@textoemciclo";
          const cleanedScenes = found.reel.scenes.map(sc =>
            sc.kind === "end" && sc.signature?.toLowerCase().includes("gutto")
              ? { ...sc, signature: handle }
              : sc,
          );
          const cleanedCta =
            found.reel.cta?.label?.toLowerCase() === "ver serviços" ? undefined : found.reel.cta;
          setCurrent({
            ...found,
            reel: {
              ...found.reel,
              aspect: found.reel.aspect ?? "9:16",
              cta: cleanedCta,
              scenes: cleanedScenes,
            },
          });
        } else {
          setCurrent(found);
        }
      })
      .catch(err => {
        show(err);
        setCurrent(null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function updateCurrentReel(nextReel: ReelDoc | null) {
    setCurrent(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        title: nextReel?.title || prev.title,
        reel: nextReel,
      };
    });
    setDirty(true);
  }

  async function save(target = current) {
    if (!target) return;
    setSaving(true);
    try {
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_post", post: { ...target, format: "reel" } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar vídeo");
      setDirty(false);
      show("Vídeo salvo!", "good");
    } catch (err) {
      show(err);
    } finally {
      setSaving(false);
    }
  }

  async function downloadConcatBundle() {
    if (!current?.reel || packaging || advancedUploading || saving) return;
    const track = tracks.find(t => t.id === current.reel?.track);
    if (!track) {
      show("A trilha musical deste vídeo não foi encontrada.");
      return;
    }
    setPackaging(true);
    setPackageProgress("Preparando o pacote do editor avançado…");
    try {
      const { buildConcatBundle, MAX_CONCAT_ASSET_BYTES } = await import("@/lib/reel/concatBundle");
      const bundle = await buildConcatBundle(current.reel, track, async src => {
        const url = new URL(src, window.location.origin);
        const trustedRemote = url.hostname.endsWith(".supabase.co")
          || url.hostname.endsWith(".supabase.in")
          || url.hostname.endsWith(".public.blob.vercel-storage.com")
          || url.hostname.endsWith(".blob.vercel-storage.com");
        const sameOrigin = url.origin === window.location.origin;
        if (!sameOrigin && !(url.protocol === "https:" && trustedRemote)) {
          throw new Error("Origem externa não autorizada. Envie a imagem à biblioteca antes.");
        }
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 20_000);
        try {
          const response = await fetch(url.toString(), {
            signal: controller.signal, credentials: sameOrigin ? "same-origin" : "omit",
            cache: "no-store", mode: "cors",
          });
          if (!response.ok) throw new Error("Arquivo não disponível.");
          const size = Number(response.headers.get("content-length") || 0);
          if (size > MAX_CONCAT_ASSET_BYTES) throw new Error("Arquivo muito grande.");
          const data = await response.arrayBuffer();
          if (data.byteLength > MAX_CONCAT_ASSET_BYTES) throw new Error("Arquivo muito grande.");
          return { data, contentType: response.headers.get("content-type") ?? undefined };
        } finally {
          window.clearTimeout(timeout);
        }
      }, (step, total, src) => {
        setPackageProgress(`Baixando mídias ${step}/${total}: ${src.slice(0, 60)}`);
      });
      if (bundle.missing.length) {
        const confirmation = window.confirm(
          `Não foi possível incluir ${bundle.missing.length} mídia(s). O pacote estará incompleto.\n\n` +
          bundle.missing.slice(0, 6).join("\n") +
          "\n\nDeseja baixar o pacote parcial para continuar no Concat?"
        );
        if (!confirmation) {
          setPackageProgress("Download cancelado. Seu vídeo não foi alterado.");
          return;
        }
      }
      const zipBlob = new Blob([new Uint8Array(bundle.data)], { type: "application/zip" });
      const downloadUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `comas-${current.id.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 55)}-concat.zip`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 10_000);
      setPackageProgress(`Pacote baixado: ${bundle.included} mídia(s) incluída(s) e ${bundle.missing.length} faltando. O original segue intacto.`);
      show("Pacote para Concat preparado. Descompacte no computador e veja COMO-IMPORTAR.txt.", "good");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível criar o pacote.";
      setPackageProgress("");
      show(message);
    } finally {
      setPackaging(false);
    }
  }

  async function uploadConcatRender(file: File | null) {
    if (!file || !current?.reel || advancedUploading || saving || packaging) return;
    if (!/\.mp4$/i.test(file.name) || (file.type && file.type !== "video/mp4") ||
      file.size < 1024 || file.size > 50 * 1024 * 1024) {
      show("Selecione um MP4 exportado pelo Concat, entre 1 KB e 50 MB.");
      return;
    }
    if (dirty && !window.confirm("As alterações não salvas do Editor rápido também serão salvas ao vincular o MP4. Continuar?")) return;
    setAdvancedUploading(true);
    try {
      const data = new FormData();
      data.set("file", file);
      data.set("folder", "concat");
      const response = await fetch("/api/social/media", { method: "POST", body: data });
      const payload = await response.json();
      if (!response.ok || typeof payload?.file?.url !== "string") {
        throw new Error(payload?.error || "Não foi possível guardar o vídeo na biblioteca.");
      }
      const url: string = payload.file.url;
      if (!/^https:\/\//i.test(url) && !/^\/(?!\/)/.test(url)) {
        throw new Error("O vídeo foi enviado, mas não recebeu um endereço público reutilizável. Configure o armazenamento de mídia.");
      }
      const next = {
        ...current,
        reel: {
          ...current.reel,
          advancedRenders: [
            ...(current.reel.advancedRenders ?? []),
            {
              id: crypto.randomUUID(), editor: "concat" as const,
              url, name: file.name, size: file.size,
              createdAt: new Date().toISOString(),
            },
          ].slice(-12),
        },
      };
      const saved = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_post", post: { ...next, format: "reel" } }),
      });
      const result = await saved.json();
      if (!saved.ok) throw new Error(result.error || "MP4 guardado, mas não foi possível vinculá-lo ao post.");
      setCurrent(next);
      setDirty(false);
      show("MP4 do Concat guardado na biblioteca e vinculado a este Reel, sem substituir o original.", "good");
    } catch (error) {
      show(error instanceof Error ? error.message : "Erro ao importar o MP4 do Concat.");
    } finally {
      setAdvancedUploading(false);
    }
  }

  async function removeReel() {
    if (!current || !confirm(`Mover o vídeo "${current.title}" para a lixeira? Ele pode ser restaurado por 30 dias.`)) return;
    try {
      const res = await fetch(`/api/social/posts?id=${encodeURIComponent(current.id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao excluir vídeo");
      router.push("/admin/reels");
    } catch (err) {
      show(err);
    }
  }

  return (
    <AdminShell
      crumbs={[
        { label: "Vídeos", href: "/admin/reels" },
        { label: current?.title || "Editor de vídeo" },
      ]}
      actions={
        current ? (
          <>
            <span className={styles.saveState} data-dirty={dirty ? "true" : undefined} data-saving={saving || undefined}>
              {saving ? "Salvando…" : dirty ? "Alterações não salvas" : "Salvo"}
            </span>
            <button type="button" className={styles.button} onClick={() => setMuapiKind("image")}>
              <ImageIcon />Imagem IA
            </button>
            <button type="button" className={styles.button} onClick={() => setMuapiKind("video")}>
              <PlayIcon />Clipe IA
            </button>
            <button type="button" className={`${styles.button} ${styles.ghost} ${styles.danger}`} onClick={() => void removeReel()}>
              <TrashIcon />Mover vídeo para a lixeira
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.primary}`}
              disabled={saving || advancedUploading}
              onClick={() => void save()}
            >
              Salvar
            </button>
          </>
        ) : null
      }
    >
      <CropProvider>
        <MediaProvider folder="reels" slug="texto-em-ciclo" source="social">
          <div className={styles.sheet}>
            <div className={styles.page} data-wide>
              {lastMuapiVideo ? (
                <div className={styles.panel} style={{ padding: 12, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, background: "var(--raised)" }}>
                  <span style={{ fontSize: 13 }}>
                    <strong>Clipe 9:16 gerado com IA:</strong> pronto para baixar ou usar como B-roll.
                  </span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <a href={lastMuapiVideo} target="_blank" rel="noreferrer" download className={`${styles.button} ${styles.primary} ${styles.small}`}>
                      Abrir / Baixar MP4
                    </a>
                    <button type="button" className={`${styles.button} ${styles.ghost} ${styles.small}`} onClick={() => setLastMuapiVideo("")}>
                      Fechar
                    </button>
                  </div>
                </div>
              ) : null}

              {current === undefined ? (
                <Skeleton kind="text" label="Carregando vídeo" />
              ) : current === null ? (
                <div className={styles.emptyBody}>
                  <p style={{ margin: 0 }}>Vídeo não encontrado.</p>
                  <Link href="/admin/reels" className={`${styles.button} ${styles.primary}`}>
                    Voltar para a galeria de vídeos
                  </Link>
                </div>
              ) : (
                <>
                <div id="video-editor">
                <ReelStudio
                  detailedMode={detailedMode}
                  onDetailedModeChange={setDetailedMode}
                  slug={current.id}
                  reel={current.reel ?? null}
                  onChange={updateCurrentReel}
                  accent={theme.palette.accent}
                  company={theme.brandName}
                  notify={(msg, tone) => show(msg, tone)}
                  tracks={tracks}
                  proposal={proposal}
                  onProposal={setProposal}
                  undo={undo}
                  onUndo={setUndo}
                  generateUrl="/api/social/generate"
                  socialMode
                />
                </div>
                <details className={styles.panel} style={{ padding: "12px 16px", marginTop: 14 }}>
                  <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                    Exportação técnica para o Concat (opcional)
                  </summary>
                  <div style={{ display: "grid", gap: 12, paddingTop: 12 }}>
                    <p className={styles.hint} style={{ margin: 0, maxWidth: 740 }}>
                      Este recurso de transferência é opcional e voltado a quem já usa o programa
                      Concat no computador. O ZIP exige importação manual e não é necessário
                      para usar o editor do Comas. Para ajustar cenas e movimentos sem sair do
                      navegador, use o botão Edição detalhada abaixo.
                    </p>
                    <div>
                      <button type="button" className={`${styles.button} ${styles.primary}`}
                        onClick={() => void downloadConcatBundle()} disabled={packaging || saving || advancedUploading}>
                        {packaging ? "Preparando pacote…" : "Baixar pacote para o Concat"}
                      </button>
                    </div>
                    {packageProgress ? <p className={styles.hint} role="status" aria-live="polite"
                      style={{ margin: 0 }}>{packageProgress}</p> : null}
                    <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12, display: "grid", gap: 8 }}>
                      <strong style={{ fontSize: 13 }}>Trazer o vídeo exportado de volta</strong>
                      <p className={styles.hint} style={{ margin: 0 }}>
                        No computador, exporte o MP4 pelo Concat e escolha o arquivo aqui.
                        A cópia será guardada na biblioteca; o Reel rápido e suas cenas permanecem editáveis.
                        Limite: 50 MB.
                      </p>
                      <label style={{ display: "grid", gap: 6, maxWidth: 420 }}>
                        <span style={{ fontSize: 13 }}>MP4 exportado pelo Concat</span>
                        <input type="file" accept=".mp4,video/mp4" disabled={advancedUploading || saving}
                          onChange={event => {
                            const file = event.target.files?.[0] ?? null;
                            event.target.value = "";
                            if (file) void uploadConcatRender(file);
                          }} />
                      </label>
                      {advancedUploading ? <p role="status" className={styles.hint} style={{ margin: 0 }}>Enviando MP4 e vinculando ao projeto…</p> : null}
                      {current.reel?.advancedRenders?.length ? (
                        <div style={{ display: "grid", gap: 5 }}>
                          <strong style={{ fontSize: 13 }}>Exportações avançadas</strong>
                          {current.reel.advancedRenders.slice(-5).map(item => (
                            <a href={item.url} target="_blank" rel="noreferrer" key={item.id} style={{ fontSize: 13 }}>
                              {item.name} · {new Date(item.createdAt).toLocaleString("pt-BR")}
                            </a>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </details>
                {current.reel && !detailedMode ? (
                  <div style={{ display: "grid", justifyItems: "start", gap: 5, marginTop: 12 }}>
                    <button
                      type="button"
                      className={`${styles.button} ${styles.primary}`}
                      onClick={() => {
                        setDetailedMode(true);
                        window.requestAnimationFrame(() => {
                          document.getElementById("video-editor")?.scrollIntoView({
                            behavior: "smooth", block: "start",
                          });
                        });
                      }}
                    >
                      Edição detalhada
                    </button>
                    <span className={styles.hint}>
                      Ajuste individualmente tempos, movimentos, cenas e transições no Comas.
                    </span>
                  </div>
                ) : null}
                </>
              )}
            </div>
          </div>

          <MuapiGeneratorDialog
            open={muapiKind !== null}
            kindFilter={muapiKind ?? "image"}
            onResult={(url, meta) => {
              if (muapiKind === "video") {
                setLastMuapiVideo(url);
                show(meta.costUsd ? `Clipe gerado com IA ($${meta.costUsd.toFixed(4)})!` : "Clipe gerado com IA!", "good");
              } else if (current?.reel) {
                const doc = current.reel;
                const nextScene = {
                  id: `muapi-${Date.now().toString(36)}`,
                  kind: "image" as const,
                  at: doc.end,
                  enter: "fade" as const,
                  src: url,
                  body: theme.brandName,
                };
                updateCurrentReel({
                  ...doc,
                  end: doc.end + 12,
                  scenes: [...doc.scenes, nextScene],
                });
                show(meta.costUsd ? `Cena adicionada na timeline ($${meta.costUsd.toFixed(4)})!` : "Cena adicionada na timeline!", "good");
              }
            }}
            onClose={() => setMuapiKind(null)}
          />

          <Toast toast={toast} onClose={clear} />
        </MediaProvider>
      </CropProvider>
    </AdminShell>
  );
}
