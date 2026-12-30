"use client";
/* eslint-disable @next/next/no-img-element -- thumbnail preview of social media assets. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { newReel } from "@/lib/reel/sceneFields";
import { beatTime, type ReelTrack } from "@/lib/reel/tracks";
import type { ReelDoc, ReelScene } from "@/lib/reel/types";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialPost, SocialTheme } from "@/lib/social/types";
import AdminShell from "./AdminShell";
import BusyOverlay from "./BusyOverlay";
import { Toast, useToast } from "./client";
import type { GoogleCalendarSyncResult } from "@/lib/social/googleCalendar/sync";
import { GOOGLE_CALENDAR_SETTINGS_HREF, googleSyncTrashWarning } from "./studio/googleSyncFeedback";
import { CloseIcon, CopyIcon, PlusIcon, SearchIcon, SparkIcon, TrashIcon } from "./icons";
import Skeleton from "./Skeleton";
import styles from "./admin.module.css";
import g from "./reelsGallery.module.css";

const FALLBACK_ACCENT = "#8c4a2f";

const dayLabel = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  } catch {
    return "";
  }
};

function firstSceneCover(reel: ReelDoc | null | undefined): { headline: string; image?: string } {
  const first: ReelScene | undefined = reel?.scenes?.[0];
  if (!first) return { headline: reel?.title || "Novo vídeo" };
  const clean = (text?: string) => (text ?? "").replace(/\*/g, "").replace(/\n/g, " ").trim();
  let headline = "";
  let image: string | undefined;

  switch (first.kind) {
    case "title":
    case "end":
      headline = clean(first.lines?.join(" "));
      if (first.kind === "title") image = first.image;
      break;
    case "image":
      headline = clean(first.lines?.join(" ")) || clean(first.body);
      image = first.src;
      break;
    case "list":
      headline = clean(first.heading);
      image = first.image;
      break;
    case "flow":
    case "cards":
    case "role":
      headline = clean(first.heading);
      break;
    case "quote":
      headline = clean(first.quote);
      image = first.photo;
      break;
    case "number":
      headline = `${first.prefix ?? ""}${first.value}${first.suffix ?? ""} ${clean(first.label)}`.trim();
      break;
    case "metrics":
      headline = `${first.value} ${clean(first.label)}`.trim();
      break;
    case "delta":
      headline = `${first.before?.value ?? ""} → ${first.after?.value ?? ""} ${clean(first.label)}`.trim();
      break;
    case "compare":
      headline = `${first.before?.label ?? ""} → ${first.after?.label ?? ""}`.trim();
      image = first.after?.src || first.before?.src;
      break;
    case "screens":
      headline = clean(first.title);
      image = first.boards?.[0]?.src || first.shots?.[0]?.src;
      break;
  }

  return { headline: headline || reel?.title || "Novo vídeo", image };
}

function durationLabel(reel: ReelDoc | null | undefined, tracks: ReelTrack[]): string {
  if (!reel) return "";
  const track = tracks.find(t => t.id === reel.track) ?? tracks[0];
  if (!track) return "";
  const sec = Math.max(1, Math.round(beatTime(track, reel.end)));
  return `${sec}s`;
}

export default function AdminReelsGallery({ tracks }: { tracks: ReelTrack[] }) {
  const router = useRouter();
  const createDialogRef = useRef<HTMLDialogElement>(null);
  const [reels, setReels] = useState<SocialPost[] | null>(null);
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(tracks[0]?.id ?? "bull");
  const [query, setQuery] = useState("");
  const [idea, setIdea] = useState("");
  const [busyLabel, setBusyLabel] = useState("");
  const [syncErrorBanner, setSyncErrorBanner] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("googleSync") === "error",
  );
  const { toast, show, clear } = useToast();

  const selectedTrack = useMemo(
    () => tracks.find(t => t.id === selectedTrackId) ?? tracks[0],
    [tracks, selectedTrackId],
  );

  const openCreateModal = () => createDialogRef.current?.showModal();
  const closeCreateModal = () => createDialogRef.current?.close();

  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("criar") === "novo") {
      openCreateModal();
    }
  }, []);

  useEffect(() => {
    fetch("/api/social/posts", { cache: "no-store" })
      .then(async r => {
        if (r.status === 401) {
          window.location.replace("/admin/login?next=%2Fadmin%2Freels");
          return null;
        }
        return r.json();
      })
      .then(data => {
        if (!data) return;
        const all = Array.isArray(data.posts) ? (data.posts as SocialPost[]) : [];
        const onlyReels = all.filter(p => p.format === "reel" || p.reel);
        if (data.theme) setTheme(data.theme as SocialTheme);
        setReels(onlyReels);
      })
      .catch(err => {
        show(err);
        setReels([]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = useMemo(() => {
    const list = reels ?? [];
    const q = query.trim().toLowerCase();
    return list.filter(r => !q || `${r.title} ${r.caption}`.toLowerCase().includes(q));
  }, [reels, query]);

  async function createBlankReel() {
    setBusyLabel("Criando vídeo vertical 9:16…");
    try {
      const now = new Date().toISOString();
      const title = idea.trim() ? idea.trim().slice(0, 64) : "Novo vídeo";
      const doc: ReelDoc = {
        ...newReel(theme.palette.accent || FALLBACK_ACCENT, title, selectedTrack?.id ?? "bull", theme.handle || theme.brandName),
        aspect: "9:16",
      };
      const post: SocialPost = {
        id: `reel_${Date.now().toString(36)}`,
        title,
        format: "reel",
        status: "in_review",
        slides: [],
        reel: doc,
        caption: "",
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (!res.ok) throw new Error("Erro ao criar vídeo");
      closeCreateModal();
      router.push(`/admin/reels/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setBusyLabel("");
    }
  }

  async function createWithAI() {
    setBusyLabel("A IA está montando o roteiro vertical (9:16) do seu vídeo…");
    try {
      const genRes = await fetch("/api/social/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seconds: 30,
          track: selectedTrack?.id ?? "bull",
          personality: "energetic",
          notes: idea.trim(),
        }),
      });
      const genData = await genRes.json();
      if (!genRes.ok || !genData.reel) {
        throw new Error(genData.error || "Não foi possível gerar o roteiro agora.");
      }

      const generatedReel: ReelDoc = {
        ...(genData.reel as ReelDoc),
        aspect: "9:16",
      };
      const now = new Date().toISOString();
      const post: SocialPost = {
        id: `reel_${Date.now().toString(36)}`,
        title: generatedReel.title || idea.trim().slice(0, 64) || "Novo Reel com IA",
        format: "reel",
        status: "in_review",
        slides: [],
        reel: generatedReel,
        caption: "",
        createdAt: now,
        updatedAt: now,
      };
      const saveRes = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (!saveRes.ok) throw new Error("Erro ao salvar vídeo gerado");
      closeCreateModal();
      router.push(`/admin/reels/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setBusyLabel("");
    }
  }

  async function duplicateReel(item: SocialPost) {
    setBusyLabel("Duplicando vídeo…");
    try {
      const now = new Date().toISOString();
      const copyTitle = `${item.title} (cópia)`;
      const copyReel: ReelDoc | undefined = item.reel
        ? { ...structuredClone(item.reel), title: copyTitle, aspect: item.reel.aspect ?? "9:16" }
        : undefined;
      const copy: SocialPost = {
        ...structuredClone(item),
        id: `reel_${Date.now().toString(36)}`,
        title: copyTitle,
        reel: copyReel,
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post: copy }),
      });
      if (!res.ok) throw new Error("Erro ao duplicar vídeo");
      setReels(list => [copy, ...(list ?? [])]);
      show("Cópia criada na galeria!", "good");
    } catch (err) {
      show(err);
    } finally {
      setBusyLabel("");
    }
  }

  async function deleteReel(item: SocialPost) {
    if (!confirm(`Mover o vídeo "${item.title}" para a lixeira? Ele pode ser restaurado por 30 dias.`)) return;
    try {
      const res = await fetch(`/api/social/posts?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error((data as { error?: string } | null)?.error || "Erro ao excluir vídeo");
      setReels(list => (list ?? []).filter(r => r.id !== item.id));
      const warning = googleSyncTrashWarning((data as { googleSync?: GoogleCalendarSyncResult } | null)?.googleSync, "trash");
      if (warning) {
        show(
          warning.text,
          "bad",
          warning.needsReconnect
            ? { action: { label: "Reconectar Google", onClick: () => router.push(GOOGLE_CALENDAR_SETTINGS_HREF) } }
            : undefined,
        );
      } else {
        show("Vídeo movido para a lixeira.");
      }
    } catch (err) {
      show(err);
    }
  }

  return (
    <AdminShell
      crumbs={[{ label: "Vídeos" }]}
      actions={
        <>
          <Link href="/admin/estudio/lixeira" className={styles.button}><TrashIcon />Lixeira</Link>
          <button type="button" className={styles.button} onClick={() => void createBlankReel()}>
            <PlusIcon />Em branco
          </button>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={openCreateModal}>
            <SparkIcon />Criar com IA
          </button>
        </>
      }
    >
      <div className={styles.sheet}>
        <div className={styles.page} data-wide>
          {/* BARRA COMPACTA DO WORKSPACE */}
          <header className={g.workspaceBar}>
            <div className={g.workspaceTitleWrap}>
              <h1 className={g.workspaceTitle}>Vídeos</h1>
              {reels ? <span className={g.sectionCount}>{reels.length}</span> : null}
            </div>
          </header>

          {syncErrorBanner ? (
            <div className={styles.panel} role="alert" style={{ padding: "10px 14px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, background: "#fdf6ea", borderColor: "#f0d7ad", marginBottom: 12 }}>
              <span style={{ fontSize: 13 }}>
                Vídeo movido para a lixeira no izibizi, mas pode não ter atualizado o Google Calendar. Confira sua agenda ou reconecte.
              </span>
              <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => setSyncErrorBanner(false)}>
                  Dispensar
                </button>
                <Link href={GOOGLE_CALENDAR_SETTINGS_HREF} className={`${styles.button} ${styles.small} ${styles.primary}`}>
                  Reconectar Google →
                </Link>
              </span>
            </div>
          ) : null}
          {/* GALERIA DE VÍDEOS SALVOS — LOGO NO TOPO */}
          <section className={g.gallerySection} aria-labelledby="recent-reels-title">
            <div className={styles.toolbar}>
              <h2 id="recent-reels-title" className={g.sectionHeading}>
                Seus vídeos
              </h2>
              {(reels?.length ?? 0) > 1 ? (
                <label className={styles.search}>
                  <SearchIcon />
                  <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Buscar um vídeo…"
                    aria-label="Buscar um vídeo"
                  />
                </label>
              ) : null}
            </div>

            {!reels ? (
              <Skeleton kind="rows" count={3} label="Carregando seus vídeos" />
            ) : visible.length === 0 ? (
              <div className={styles.emptyBody}>
                <p style={{ margin: 0 }}>Nenhum vídeo criado ainda.</p>
                <button type="button" className={`${styles.button} ${styles.primary}`} onClick={openCreateModal}>
                  <SparkIcon />Criar com IA
                </button>
                <button type="button" className={styles.button} onClick={() => void createBlankReel()}>
                  <PlusIcon />Começar em branco
                </button>
              </div>
            ) : (
              <div className={g.reelsGrid}>
                {visible.map(item => {
                  const reel = item.reel;
                  const aspect = reel?.aspect ?? "9:16";
                  const accent = reel?.accent || theme.palette.accent || FALLBACK_ACCENT;
                  const cover = firstSceneCover(reel);
                  const scenesCount = reel?.scenes?.length ?? 0;
                  const dur = durationLabel(reel, tracks);
                  const href = `/admin/reels/${encodeURIComponent(item.id)}`;

                  return (
                    <article key={item.id} className={g.reelCard}>
                      <Link href={href} className={g.reelPreviewLink} aria-label={`Abrir editor de ${item.title}`}>
                        <div className={g.phoneThumb} data-aspect={aspect}>
                          {cover.image ? <img src={cover.image} alt="" className={g.thumbImg} /> : null}
                          <div
                            className={g.thumbGlow}
                            style={{
                              background: `radial-gradient(circle at 20% 15%, ${accent}66 0%, transparent 65%), linear-gradient(180deg, rgb(25 7 1 / 22%) 0%, rgb(25 7 1 / 78%) 100%)`,
                            }}
                          />
                          <div className={g.thumbTop}>
                            <span className={g.aspectBadge}>{aspect}</span>
                          </div>
                          <p className={g.thumbHeadline}>{cover.headline}</p>
                          <div className={g.thumbBottom}>
                            <span className={g.thumbAccentDot} style={{ background: accent }} />
                            <span className={g.thumbPlay} aria-hidden>
                              <svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
                            </span>
                          </div>
                        </div>
                      </Link>

                      <div className={g.reelBody}>
                        <Link href={href} className={g.reelTitleLink}>
                          {item.title}
                        </Link>
                        <span className={g.reelMeta}>
                          {scenesCount} {scenesCount === 1 ? "cena" : "cenas"}
                          {dur ? ` · ${dur}` : ""} · {dayLabel(item.updatedAt)}
                        </span>
                        <div className={g.reelActions}>
                          <Link href={href} className={`${styles.button} ${styles.small}`}>
                            Abrir
                          </Link>
                          <button
                            type="button"
                            className={`${styles.button} ${styles.ghost} ${styles.small} ${styles.iconButton}`}
                            title="Duplicar vídeo"
                            aria-label={`Duplicar ${item.title}`}
                            onClick={() => void duplicateReel(item)}
                          >
                            <CopyIcon />
                          </button>
                          <button
                            type="button"
                            className={`${styles.button} ${styles.ghost} ${styles.small} ${styles.iconButton} ${styles.danger}`}
                            title="Mover vídeo para a lixeira"
                            aria-label={`Mover ${item.title} para a lixeira`}
                            onClick={() => void deleteReel(item)}
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* TRILHAS SINCRONIZADAS (RAIL HORIZONTAL COMPACTO) */}
          {tracks.length > 0 ? (
            <section className={g.tracksSection} aria-labelledby="tracks-section-title">
              <div className={g.sectionHeadRow}>
                <div>
                  <h2 id="tracks-section-title" className={g.sectionHeading}>Trilhas prontas para o ritmo</h2>
                  <p className={g.sectionSub}>Toque na música base para o próximo vídeo.</p>
                </div>
                <span className={g.sectionCount}>{tracks.length} {tracks.length === 1 ? "trilha" : "trilhas"}</span>
              </div>

              <div className={g.tracksGrid}>
                {tracks.map(track => {
                  const active = track.id === selectedTrack?.id;
                  const sectionLabels = Array.from(new Set(track.sections.map(s => s.label))).slice(0, 3);
                  return (
                    <button
                      key={track.id}
                      type="button"
                      className={g.trackCard}
                      aria-pressed={active}
                      onClick={() => setSelectedTrackId(track.id)}
                    >
                      <div className={g.trackTop}>
                        <strong className={g.trackTitle}>{track.title}</strong>
                        <span className={g.trackBpm}>{Math.round(track.bpm)} BPM</span>
                      </div>
                      <span className={g.trackArtist}>
                        {track.artist} · {Math.round(track.length)}s
                      </span>
                      {sectionLabels.length > 0 ? (
                        <span className={g.trackStructure}>{sectionLabels.join(" → ")}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      </div>

      {/* MODAL / SHEET FOCADO: CRIAR VÍDEO */}
      <dialog
        ref={createDialogRef}
        className={g.modalDialog}
        aria-labelledby="create-reel-title"
        onClick={event => {
          if (event.target === event.currentTarget) closeCreateModal();
        }}
      >
        <div className={g.modalHead}>
          <h2 id="create-reel-title">Criar novo vídeo 9:16</h2>
          <button type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton}`} aria-label="Fechar" onClick={closeCreateModal}>
            <CloseIcon />
          </button>
        </div>
        <div className={g.modalBody}>
          <div className={g.composerBox}>
            <textarea
              className={g.heroInput}
              value={idea}
              onChange={e => setIdea(e.target.value)}
              placeholder="Ex.: 3 erros comuns na introdução da redação do ENEM e como corrigir na hora…"
              aria-label="Tema ou ideia do vídeo"
            />
          </div>

          {tracks.length > 0 ? (
            <label className={styles.field}>
              <span className={styles.label}>Trilha sonora sincronizada</span>
              <select
                className={styles.select}
                value={selectedTrackId}
                onChange={e => setSelectedTrackId(e.target.value)}
              >
                {tracks.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.title} — {t.artist} ({Math.round(t.bpm)} BPM)
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" }}>
            <button type="button" className={styles.button} onClick={() => void createBlankReel()}>
              <PlusIcon />Em branco
            </button>
            <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => void createWithAI()}>
              <SparkIcon />Criar com IA
            </button>
          </div>
        </div>
      </dialog>

      <BusyOverlay label={busyLabel} />
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
