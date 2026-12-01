"use client";
/* eslint-disable @next/next/no-img-element -- thumbnail preview of social media assets. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { newReel } from "@/lib/reel/sceneFields";
import { beatTime, type ReelTrack } from "@/lib/reel/tracks";
import type { ReelDoc, ReelScene } from "@/lib/reel/types";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialPost, SocialTheme } from "@/lib/social/types";
import AdminShell from "./AdminShell";
import BusyOverlay from "./BusyOverlay";
import { Toast, useToast } from "./client";
import { CopyIcon, PlusIcon, SearchIcon, SparkIcon, TrashIcon } from "./icons";
import Skeleton from "./Skeleton";
import styles from "./admin.module.css";
import g from "./reelsGallery.module.css";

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
  const [reels, setReels] = useState<SocialPost[] | null>(null);
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(tracks[0]?.id ?? "bull");
  const [query, setQuery] = useState("");
  const [idea, setIdea] = useState("");
  const [busyLabel, setBusyLabel] = useState("");
  const { toast, show, clear } = useToast();

  const selectedTrack = useMemo(
    () => tracks.find(t => t.id === selectedTrackId) ?? tracks[0],
    [tracks, selectedTrackId],
  );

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

        if (onlyReels.length === 0) {
          const now = new Date().toISOString();
          const starter: SocialPost = {
            id: "reel_demo_clareza",
            title: "Dica rápida: Clareza na escrita",
            format: "reel",
            status: "in_review",
            slides: [],
            reel: {
              ...newReel(data.theme?.palette?.accent ?? "#d9266f", "Clareza na escrita", tracks[0]?.id ?? "bull"),
              aspect: "9:16",
            },
            caption: "Escrever bem é facilitar o caminho de quem lê.\n\n#textoemciclo #escrita #reels",
            createdAt: now,
            updatedAt: now,
          };
          setReels([starter]);
          void fetch("/api/social/posts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ post: starter }),
          }).catch(() => {});
        } else {
          setReels(onlyReels);
        }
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
      const title = idea.trim() ? idea.trim().slice(0, 64) : "Novo vídeo · Texto em Ciclo";
      const doc: ReelDoc = {
        ...newReel(theme.palette.accent || "#d9266f", title, selectedTrack?.id ?? "bull", theme.handle || "@textoemciclo"),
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
          notes: idea.trim() || "Dica prática de redação e escrita para o Instagram @textoemciclo",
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
      if (!res.ok) throw new Error("Erro ao excluir vídeo");
      setReels(list => (list ?? []).filter(r => r.id !== item.id));
      show("Vídeo movido para a lixeira.");
    } catch (err) {
      show(err);
    }
  }

  const featuredReel = reels?.[0];
  const featuredCover = firstSceneCover(featuredReel?.reel);
  const featuredAccent = featuredReel?.reel?.accent || theme.palette.accent || "#d9266f";
  const featuredAspect = featuredReel?.reel?.aspect ?? "9:16";
  const featuredHref = featuredReel ? `/admin/reels/${encodeURIComponent(featuredReel.id)}` : null;

  return (
    <AdminShell
      crumbs={[{ label: "Vídeos (Reels)" }]}
      actions={
        <>
          <Link href="/admin/estudio/lixeira" className={styles.button}><TrashIcon />Lixeira</Link>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => void createBlankReel()}>
            <PlusIcon />Novo vídeo
          </button>
        </>
      }
    >
      <div className={styles.sheet}>
        <div className={styles.page}>
          {/* HERO DE ENTRADA: COMPOSER + PALCO 9:16 */}
          <section className={g.heroCard} aria-label="Criar novo vídeo">
            <div className={g.heroGrid}>
              <div className={g.heroCopy}>
                <div>
                  <h1 className={g.heroTitle}>Vídeos verticais 9:16 com roteiro e trilha</h1>
                  <p className={g.heroSub}>
                    Descreva um tema para montar cenas sincronizadas com a batida da trilha, ou comece um vídeo em branco no editor.
                  </p>
                </div>

                <ul className={g.heroFacts} aria-label="Resumo do estúdio de vídeo">
                  <li>Formatos 9:16 e 16:9</li>
                  <li>{tracks.length} {tracks.length === 1 ? "trilha sincronizada" : "trilhas sincronizadas"}</li>
                  <li>{reels ? `${reels.length} ${reels.length === 1 ? "vídeo salvo" : "vídeos salvos"}` : "Carregando galeria"}</li>
                </ul>

                <div className={g.composerBox}>
                  <textarea
                    className={g.heroInput}
                    value={idea}
                    onChange={e => setIdea(e.target.value)}
                    placeholder="Ex.: 3 erros comuns na introdução da redação do ENEM e como corrigir na hora…"
                    aria-label="Tema ou ideia do vídeo"
                  />

                  <div className={g.composerBar}>
                    {selectedTrack ? (
                      <span className={g.selectedTrackPill}>
                        Trilha: <strong>{selectedTrack.title}</strong> · {Math.round(selectedTrack.bpm)} BPM
                      </span>
                    ) : null}

                    <div className={g.heroActions}>
                      <button type="button" className={styles.button} onClick={() => void createBlankReel()}>
                        <PlusIcon />Começar em branco
                      </button>
                      <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => void createWithAI()}>
                        <SparkIcon />Criar roteiro com IA
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className={g.heroVisual}>
                {featuredHref ? (
                  <Link href={featuredHref} className={g.heroStage} aria-label={`Abrir vídeo ${featuredReel?.title ?? ""}`}>
                    <div className={g.heroPhone} data-aspect={featuredAspect}>
                      {featuredCover.image ? <img src={featuredCover.image} alt="" className={g.thumbImg} /> : null}
                      <div
                        className={g.thumbGlow}
                        style={{
                          background: `radial-gradient(circle at 20% 15%, ${featuredAccent}66 0%, transparent 65%), linear-gradient(180deg, rgb(12 13 22 / 22%) 0%, rgb(12 13 22 / 82%) 100%)`,
                        }}
                      />
                      <div className={g.thumbTop}>
                        <span className={g.aspectBadge}>{featuredAspect}</span>
                      </div>
                      <p className={g.heroPhoneHeadline}>{featuredCover.headline}</p>
                      <div className={g.thumbBottom}>
                        <span className={g.thumbAccentDot} style={{ background: featuredAccent }} />
                        <span className={g.thumbPlay} aria-hidden>
                          <svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
                        </span>
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div className={g.heroStage} aria-hidden="true">
                    <div className={g.heroPhone} data-aspect="9:16">
                      <div
                        className={g.thumbGlow}
                        style={{
                          background: `radial-gradient(circle at 20% 15%, #d9266f55 0%, transparent 65%), linear-gradient(180deg, rgb(12 13 22 / 22%) 0%, rgb(12 13 22 / 82%) 100%)`,
                        }}
                      />
                      <div className={g.thumbTop}>
                        <span className={g.aspectBadge}>9:16</span>
                      </div>
                      <p className={g.heroPhoneHeadline}>Clareza na escrita</p>
                      <div className={g.thumbBottom}>
                        <span className={g.thumbAccentDot} style={{ background: "#d9266f" }} />
                        <span className={g.thumbPlay} aria-hidden>
                          <svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* TRILHAS SINCRONIZADAS */}
          {tracks.length > 0 ? (
            <section className={g.tracksSection} aria-labelledby="tracks-section-title">
              <div className={g.sectionHeadRow}>
                <div>
                  <h2 id="tracks-section-title" className={g.sectionHeading}>Trilhas prontas para o ritmo</h2>
                  <p className={g.sectionSub}>Escolha a música base para o próximo vídeo; as cenas acompanham as batidas automaticamente.</p>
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

          {/* GALERIA DE VÍDEOS SALVOS */}
          <section className={g.gallerySection} aria-labelledby="recent-reels-title">
            <div className={styles.toolbar}>
              <h2 id="recent-reels-title" className={g.sectionHeading}>
                Vídeos recentes {reels ? <span className={g.sectionCountInline}>({reels.length})</span> : null}
              </h2>
              {(reels?.length ?? 0) > 2 ? (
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
                <p style={{ margin: 0 }}>Nenhum vídeo encontrado.</p>
                <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => void createBlankReel()}>
                  <PlusIcon />Criar primeiro vídeo
                </button>
              </div>
            ) : (
              <div className={g.reelsGrid}>
                {visible.map(item => {
                  const reel = item.reel;
                  const aspect = reel?.aspect ?? "9:16";
                  const accent = reel?.accent || theme.palette.accent || "#d9266f";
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
                              background: `radial-gradient(circle at 20% 15%, ${accent}66 0%, transparent 65%), linear-gradient(180deg, rgb(12 13 22 / 25%) 0%, rgb(12 13 22 / 78%) 100%)`,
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
                          {dur ? ` · ${dur}` : ""} · {aspect} · {dayLabel(item.updatedAt)}
                        </span>
                        <div className={g.reelActions}>
                          <Link href={href} className={`${styles.button} ${styles.small}`}>
                            Abrir editor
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
        </div>
      </div>

      <BusyOverlay label={busyLabel} />
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
