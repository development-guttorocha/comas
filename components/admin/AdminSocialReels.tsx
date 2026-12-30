"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReelTrack } from "@/lib/reel/tracks";
import type { ReelDoc } from "@/lib/reel/types";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialPost, SocialTheme } from "@/lib/social/types";
import type { GoogleCalendarSyncResult } from "@/lib/social/googleCalendar/sync";
import { googleSyncTrashWarning } from "./studio/googleSyncFeedback";
import AdminShell from "./AdminShell";
import { Toast, useToast } from "./client";
import { CropProvider } from "./CropDialog";
import { MediaProvider } from "./MediaPicker";
import type { ReelProposal } from "./ReelStudio";
import MuapiGeneratorDialog from "./MuapiGeneratorDialog";
import Skeleton from "./Skeleton";
import { useLeaveGuard } from "./useLeaveGuard";
import { CloseIcon, MoreIcon } from "./icons";
import { Button } from "./ui/Button";
import { StudioTopBar } from "./ui/StudioShell";

const ReelStudio = dynamic(() => import("./ReelStudio"), {
  ssr: false,
  loading: () => <Skeleton kind="text" label="Abrindo o estúdio de vídeo" />,
});

export default function AdminSocialReels({ id, tracks }: { id: string; tracks: ReelTrack[] }) {
  const router = useRouter();
  const editVersionRef = useRef(0);
  const optionsMenuRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<SocialPost | null | undefined>(undefined);
  const [savedSnapshot, setSavedSnapshot] = useState<SocialPost | null>(null);
  const [savedRevision, setSavedRevision] = useState("");
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [packaging, setPackaging] = useState(false);
  const [advancedUploading, setAdvancedUploading] = useState(false);
  // This is a workspace view preference only; switching modes never saves
  // a modified ReelDoc nor changes scene or music data.
  const [detailedMode, setDetailedMode] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [concatOpen, setConcatOpen] = useState(false);
  const [packageProgress, setPackageProgress] = useState("");
  const [proposal, setProposal] = useState<ReelProposal | null>(null);
  const [undo, setUndo] = useState<ReelDoc | null>(null);
  const [muapiKind, setMuapiKind] = useState<"image" | "video" | null>(null);
  const [lastMuapiVideo, setLastMuapiVideo] = useState<string>("");
  const { toast, show, clear } = useToast();

  useEffect(() => {
    if (!optionsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (optionsMenuRef.current && !optionsMenuRef.current.contains(e.target as Node)) {
        setOptionsOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [optionsOpen]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/social/posts?id=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async r => {
        if (r.status === 401) {
          window.location.replace(`/admin/login?next=${encodeURIComponent(`/admin/reels/${id}`)}`);
          return null;
        }
        if (r.status === 404) {
          if (!cancelled) setCurrent(null);
          return null;
        }
        const data = (await r.json().catch(() => null)) as { post?: SocialPost; theme?: SocialTheme; error?: string } | null;
        if (!r.ok) throw new Error(data?.error || "Não foi possível carregar o vídeo.");
        return data;
      })
      .then(data => {
        if (cancelled || !data) return;
        const loadedTheme = data.theme ?? DEFAULT_SOCIAL_THEME;
        if (data.theme) setTheme(loadedTheme);
        const found = data.post ?? null;
        let normalized = found;
        if (found && found.reel) {
          const handle = loadedTheme.handle || loadedTheme.brandName || "";
          const cleanedScenes = found.reel.scenes.map(sc =>
            sc.kind === "end" && sc.signature?.toLowerCase().includes("gutto")
              ? { ...sc, signature: handle }
              : sc,
          );
          const cleanedCta =
            found.reel.cta?.label?.toLowerCase() === "ver serviços" ? undefined : found.reel.cta;
          normalized = {
            ...found,
            reel: {
              ...found.reel,
              aspect: found.reel.aspect ?? "9:16",
              cta: cleanedCta,
              scenes: cleanedScenes,
            },
          };
        }
        setCurrent(normalized);
        setSavedSnapshot(normalized);
        setSavedRevision(normalized?.updatedAt ?? "");
      })
      .catch(err => {
        if (cancelled) return;
        show(err);
        setCurrent(null);
      });
    return () => {
      cancelled = true;
    };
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
    editVersionRef.current += 1;
    setSaveError("");
    setDirty(true);
  }

  const save = useCallback(async (target = current, silent = false): Promise<boolean> => {
    if (!target) return false;
    const versionAtStart = editVersionRef.current;
    setSaving(true);
    setSaveError("");
    try {
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_post", post: { ...target, format: "reel" } }),
      });
      const data = (await res.json().catch(() => ({}))) as { post?: SocialPost; error?: string };
      if (!res.ok) throw new Error(data.error || "Erro ao salvar vídeo");
      const saved = data.post ?? target;
      setSavedSnapshot(saved);
      setSavedRevision(saved.updatedAt);
      if (editVersionRef.current === versionAtStart) {
        setDirty(false);
      }
      if (!silent) show("Vídeo salvo!", "good");
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao salvar vídeo.";
      setSaveError(message);
      if (!silent) show(err);
      return false;
    } finally {
      setSaving(false);
    }
  }, [current, show]);

  // Quiet auto-save after 1.6s of inactivity; pauses on error until the user edits or retries
  useEffect(() => {
    if (!current || !dirty || saving || saveError || packaging || advancedUploading) return;
    const timer = window.setTimeout(() => {
      void save(current, true);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [advancedUploading, current, dirty, packaging, save, saveError, saving]);

  const leaveGuard = useLeaveGuard<SocialPost | null>({
    id: `reel:${id}`,
    dirty,
    value: current ?? null,
    base: savedRevision,
    restore: "offer",
    onRestore: restored => {
      if (!restored) return;
      setCurrent(restored);
      editVersionRef.current += 1;
      setSaveError("");
      setDirty(true);
    },
    onDiscard: () => {
      setCurrent(savedSnapshot);
      setSaveError("");
      setDirty(false);
    },
    onSave: () => save(current, false),
  });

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
      link.download = `izibizi-${current.id.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 55)}-concat.zip`;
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
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error((data as { error?: string } | null)?.error || "Erro ao excluir vídeo");
      const warning = googleSyncTrashWarning((data as { googleSync?: GoogleCalendarSyncResult } | null)?.googleSync, "trash");
      router.push(warning ? "/admin/reels?googleSync=error" : "/admin/reels");
    } catch (err) {
      show(err);
    }
  }

  return (
    <AdminShell crumbs={[]} immersive>
      <CropProvider>
        <MediaProvider folder="reels" slug="texto-em-ciclo" source="social">
          <div className="grid h-dvh w-full grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-comas-bg text-comas-ink">
            <StudioTopBar
              backHref="/admin/reels"
              backLabel="Vídeos"
              title={current?.reel?.title ?? current?.title ?? ""}
              onTitleChange={
                current
                  ? val => {
                      if (current.reel) {
                        updateCurrentReel({ ...current.reel, title: val });
                      } else {
                        setCurrent(prev => (prev ? { ...prev, title: val } : prev));
                        editVersionRef.current += 1;
                        setSaveError("");
                        setDirty(true);
                      }
                    }
                  : undefined
              }
              titlePlaceholder="Nome do vídeo"
              saving={saving}
              dirty={dirty}
              saveError={saveError}
              onRetrySave={() => void save()}
              actions={
                current ? (
                  <div ref={optionsMenuRef} className="relative flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Opções do vídeo"
                      aria-label="Opções do vídeo"
                      aria-expanded={optionsOpen}
                      onClick={() => setOptionsOpen(v => !v)}
                    >
                      <MoreIcon />
                    </Button>
                    {optionsOpen ? (
                      <div
                        role="menu"
                        className="absolute top-[calc(100%+6px)] right-0 z-40 grid min-w-[230px] gap-0.5 rounded-2xl border border-comas-border bg-comas-surface p-1.5 shadow-comas-float"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          disabled={saving || !dirty || advancedUploading}
                          onClick={() => {
                            setOptionsOpen(false);
                            void save();
                          }}
                          className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-[13px] font-medium text-comas-ink transition-colors hover:bg-comas-surface-hover disabled:pointer-events-none disabled:opacity-45"
                        >
                          Salvar agora
                        </button>
                        {current.reel ? (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOptionsOpen(false);
                              setDetailedMode(v => !v);
                            }}
                            className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-[13px] font-medium text-comas-ink transition-colors hover:bg-comas-surface-hover"
                          >
                            {detailedMode ? "Voltar ao estúdio visual" : "Edição detalhada (cenas)"}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOptionsOpen(false);
                            setConcatOpen(true);
                          }}
                          className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-[13px] font-medium text-comas-ink transition-colors hover:bg-comas-surface-hover"
                        >
                          Exportar pacote Concat
                        </button>
                        <div className="my-1 h-px bg-comas-border" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOptionsOpen(false);
                            void removeReel();
                          }}
                          className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-[13px] font-medium text-comas-danger transition-colors hover:bg-comas-danger-soft"
                        >
                          Mover vídeo para a lixeira
                        </button>
                      </div>
                    ) : null}
                    <Button
                      variant="pill"
                      size="pill"
                      disabled={saving || advancedUploading}
                      onClick={() => void save()}
                    >
                      {saving ? "Salvando…" : "Salvar"}
                    </Button>
                  </div>
                ) : null
              }
            />

            <div className="flex min-h-0 flex-col overflow-hidden">
              {lastMuapiVideo ? (
                <div className="mx-3 mb-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-comas-border bg-comas-surface px-3.5 py-2.5 shadow-comas-sm md:mx-6">
                  <span className="text-[13px] text-comas-ink">
                    <strong>Clipe 9:16 gerado com IA:</strong> pronto para baixar ou usar como B-roll.
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={lastMuapiVideo}
                      target="_blank"
                      rel="noreferrer"
                      download
                      className="inline-flex h-8 items-center rounded-lg bg-comas-ink px-3 text-xs font-semibold text-comas-surface hover:bg-comas-ink/90"
                    >
                      Abrir / Baixar MP4
                    </a>
                    <Button variant="ghost" size="sm" onClick={() => setLastMuapiVideo("")}>
                      Fechar
                    </Button>
                  </div>
                </div>
              ) : null}

              {current === undefined ? (
                <div className="grid flex-1 place-items-center p-6">
                  <Skeleton kind="text" label="Carregando vídeo" />
                </div>
              ) : current === null ? (
                <div className="grid flex-1 place-items-center p-6">
                  <div className="grid max-w-sm gap-3 rounded-2xl border border-comas-border bg-comas-surface p-6 text-center shadow-comas-sm">
                    <p className="m-0 text-sm text-comas-ink-soft">Vídeo não encontrado.</p>
                    <Link
                      href="/admin/reels"
                      className="inline-flex h-10 items-center justify-center rounded-xl bg-comas-ink px-4 text-sm font-medium text-comas-surface hover:bg-comas-ink/90"
                    >
                      Voltar para a galeria de vídeos
                    </Link>
                  </div>
                </div>
              ) : (
                <div
                  id="video-editor"
                  data-detailed={detailedMode || undefined}
                  className={
                    detailedMode
                      ? "flex-1 min-h-0 overflow-auto p-3 md:px-6 md:pb-6"
                      : "flex-1 min-h-0 overflow-hidden"
                  }
                >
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
                    onGenerateImage={() => setMuapiKind("image")}
                    onGenerateClip={() => setMuapiKind("video")}
                    socialMode
                    fullScreen
                  />
                </div>
              )}
            </div>
          </div>

          {concatOpen && current?.reel ? (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="concat-modal-title"
              onClick={() => setConcatOpen(false)}
              className="fixed inset-0 z-50 grid place-items-center bg-comas-ink/45 p-4 backdrop-blur-[5px]"
            >
              <div
                onClick={e => e.stopPropagation()}
                className="w-full max-w-[520px] max-h-[86dvh] overflow-auto rounded-2xl border border-comas-border bg-comas-surface shadow-comas-float"
              >
                <div className="flex items-center justify-between border-b border-comas-border bg-comas-surface-muted px-4 py-3">
                  <h2 id="concat-modal-title" className="m-0 text-base font-bold text-comas-ink">
                    Exportação técnica para o Concat
                  </h2>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Fechar"
                    onClick={() => setConcatOpen(false)}
                  >
                    <CloseIcon />
                  </Button>
                </div>
                <div className="grid gap-4 p-4">
                  <p className="m-0 text-[13px] leading-relaxed text-comas-ink-muted">
                    Recurso opcional para quem finaliza no programa Concat no computador. O pacote ZIP reúne
                    as mídias e a trilha deste vídeo.
                  </p>
                  <div>
                    <Button
                      variant="primary"
                      onClick={() => void downloadConcatBundle()}
                      disabled={packaging || saving || advancedUploading}
                    >
                      {packaging ? "Preparando pacote…" : "Baixar pacote para o Concat (.zip)"}
                    </Button>
                  </div>
                  {packageProgress ? (
                    <p className="m-0 text-xs text-comas-ink-muted" role="status" aria-live="polite">
                      {packageProgress}
                    </p>
                  ) : null}
                  <div className="grid gap-2 border-t border-comas-border pt-3.5">
                    <strong className="text-[13px] text-comas-ink">Trazer o vídeo exportado de volta</strong>
                    <p className="m-0 text-xs text-comas-ink-muted">
                      Exporte o MP4 pelo Concat e envie aqui (até 50 MB). A cópia fica na biblioteca sem
                      substituir o projeto editável.
                    </p>
                    <label className="grid max-w-sm gap-1.5">
                      <span className="text-xs font-medium text-comas-ink-soft">MP4 exportado pelo Concat</span>
                      <input
                        type="file"
                        accept=".mp4,video/mp4"
                        disabled={advancedUploading || saving}
                        className="text-xs text-comas-ink-soft file:mr-3 file:rounded-lg file:border file:border-comas-border file:bg-comas-surface-muted file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-comas-ink"
                        onChange={event => {
                          const file = event.target.files?.[0] ?? null;
                          event.target.value = "";
                          if (file) void uploadConcatRender(file);
                        }}
                      />
                    </label>
                    {advancedUploading ? (
                      <p role="status" className="m-0 text-xs text-comas-ink-muted">
                        Enviando MP4 e vinculando ao projeto…
                      </p>
                    ) : null}
                    {current.reel?.advancedRenders?.length ? (
                      <div className="grid gap-1 pt-1">
                        <strong className="text-xs text-comas-ink">Exportações avançadas</strong>
                        {current.reel.advancedRenders.slice(-5).map(item => (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            key={item.id}
                            className="text-xs font-medium text-comas-ink underline decoration-comas-border-strong underline-offset-2 hover:decoration-comas-ink"
                          >
                            {item.name} · {new Date(item.createdAt).toLocaleString("pt-BR")}
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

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

          {leaveGuard.dialog}
          <Toast toast={toast} onClose={clear} />
        </MediaProvider>
      </CropProvider>
    </AdminShell>
  );
}
