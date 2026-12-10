"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { blankSlide, DEFAULT_PALETTE_ID } from "@/lib/social/canvas";
import { STARTER_TEMPLATES } from "@/lib/social/starterTemplates";
import type { CalendarPost } from "@/lib/social/calendar";
import type { SocialPost } from "@/lib/social/types";
import AdminShell from "./AdminShell";
import { api, Toast, useToast } from "./client";
import { CalendarIcon, ImagesIcon, PagesIcon, PlayIcon, PlusIcon, SparkIcon } from "./icons";
import Skeleton from "./Skeleton";
import styles from "./admin.module.css";
import h from "./adminHome.module.css";

type GoogleConnStatus = { connected?: boolean; email?: string | null; configured?: boolean };
type ZernioAccountsStatus = { configured?: boolean; accounts?: Array<{ id: string; username?: string }> };

function greetingForHour(hour: number) {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function formatDayShort(iso?: string | null) {
  if (!iso) return "";
  try {
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
    return parsed.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  } catch {
    return "";
  }
}

export default function AdminHomeToday() {
  const router = useRouter();
  const [posts, setPosts] = useState<SocialPost[] | null>(null);
  const [calendarPosts, setCalendarPosts] = useState<CalendarPost[]>([]);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [google, setGoogle] = useState<GoogleConnStatus | null>(null);
  const [zernio, setZernio] = useState<ZernioAccountsStatus | null>(null);
  const [quickIdea, setQuickIdea] = useState("");
  const [savingIdea, setSavingIdea] = useState(false);
  const { toast, show, clear } = useToast();

  useEffect(() => {
    api<{ posts: SocialPost[]; aiProvider: string | null }>("/api/social/posts")
      .then(data => {
        setPosts(Array.isArray(data.posts) ? data.posts : []);
        setAiProvider(data.aiProvider);
      })
      .catch(err => {
        show(err);
        setPosts([]);
      });

    api<{ posts: CalendarPost[] }>("/api/social/calendar")
      .then(data => {
        if (Array.isArray(data.posts)) setCalendarPosts(data.posts);
      })
      .catch(() => {});

    fetch("/api/social/google/connection", { cache: "no-store" })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) setGoogle(data as GoogleConnStatus);
      })
      .catch(() => {});

    fetch("/api/social/zernio/accounts", { cache: "no-store" })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) setZernio(data as ZernioAccountsStatus);
      })
      .catch(() => {});
  }, [show]);

  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);

  const todayLabel = useMemo(() => {
    try {
      return new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
    } catch {
      return "";
    }
  }, []);

  const studioPosts = useMemo(
    () => (posts ?? []).filter(p => p.format === "studio_doc" || p.studioDoc),
    [posts],
  );

  const upcomingWeek = useMemo(() => {
    const end = new Date();
    end.setDate(end.getDate() + 7);
    const endIso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
    return calendarPosts
      .filter(p => p.plannedDate && p.plannedDate >= todayIso && p.plannedDate <= endIso)
      .sort((a, b) => (a.plannedDate ?? "").localeCompare(b.plannedDate ?? ""));
  }, [calendarPosts, todayIso]);

  const unscheduledCount = useMemo(
    () => calendarPosts.filter(p => !p.plannedDate).length,
    [calendarPosts],
  );

  async function saveQuickIdea(openNow: boolean) {
    const text = quickIdea.trim();
    if (text.length < 3 || savingIdea) return;
    setSavingIdea(true);
    try {
      const now = new Date().toISOString();
      const slide = blankSlide("carousel");
      const post: SocialPost = {
        id: `studio_${Date.parse(now).toString(36)}`,
        title: text.slice(0, 80),
        format: "studio_doc",
        status: "draft_ai",
        slides: [],
        studioDoc: {
          artDirection: "editorial",
          aspect: "carousel",
          blocks: [
            {
              type: "socialCover",
              props: { eyebrow: "IDEIA RÁPIDA", title: text, subtitle: "Rascunho capturado no Início", cta: "" },
            },
          ],
          canvas: {
            version: 1,
            paletteId: DEFAULT_PALETTE_ID,
            slides: [{ ...slide, content: { kind: "free", title: text }, elements: [] }],
          },
        },
        caption: text,
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (!res.ok) throw new Error("Não foi possível salvar sua ideia.");
      setQuickIdea("");
      setPosts(prev => [post, ...(prev ?? [])]);
      if (openNow) {
        router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
      } else {
        show("Ideia salva nos seus posts!", "good");
      }
    } catch (err) {
      show(err);
    } finally {
      setSavingIdea(false);
    }
  }

  return (
    <AdminShell
      crumbs={[{ label: "Início" }]}
      actions={
        <>
          <Link href="/admin/estudio?criar=ia" className={`${styles.button} ${styles.primary}`}>
            <SparkIcon />Criar com IA
          </Link>
          <Link href="/admin/estudio?criar=modelos" className={styles.button}>
            <ImagesIcon />Modelos
          </Link>
        </>
      }
    >
      <div className={styles.sheet}>
        <div className={`${styles.page} ${h.grid}`} data-wide>
          <header className={h.header}>
            <div>
              <h1 className={h.greeting}>{greetingForHour(new Date().getHours())}</h1>
              <p className={h.dateSub}>{todayLabel}</p>
            </div>
          </header>

          {/* Captura rápida de ideia em 5 segundos */}
          <form
            className={h.captureBox}
            onSubmit={e => {
              e.preventDefault();
              void saveQuickIdea(false);
            }}
          >
            <strong style={{ fontSize: 13.5, color: "var(--ink)" }}>Anotar uma ideia rápida antes de esquecer</strong>
            <div className={h.captureRow}>
              <input
                value={quickIdea}
                onChange={e => setQuickIdea(e.target.value)}
                placeholder="Ex.: Erro de crase que derruba a nota na competência 1…"
                aria-label="Ideia rápida de post"
              />
              <button
                type="submit"
                className={styles.button}
                disabled={savingIdea || quickIdea.trim().length < 3}
              >
                <PlusIcon />Salvar ideia
              </button>
              <button
                type="button"
                className={`${styles.button} ${styles.primary}`}
                disabled={savingIdea || quickIdea.trim().length < 3}
                onClick={() => void saveQuickIdea(true)}
              >
                Abrir no editor
              </button>
            </div>
          </form>

          {/* Ações principais em 1 toque */}
          <section className={h.quickRow} aria-label="Atalhos principais">
            <Link href="/admin/estudio?criar=ia" className={h.quickTile} data-primary>
              <span className={h.quickTileIcon}><SparkIcon /></span>
              <strong>Criar com IA</strong>
              <small>Texto, áudio, foto ou link</small>
            </Link>
            <Link href="/admin/estudio?criar=modelos" className={h.quickTile}>
              <span className={h.quickTileIcon}><ImagesIcon /></span>
              <strong>{STARTER_TEMPLATES.length} modelos</strong>
              <small>Carrossel, único e stories</small>
            </Link>
            <Link href="/admin/reels" className={h.quickTile}>
              <span className={h.quickTileIcon}><PlayIcon /></span>
              <strong>Vídeos & Reels</strong>
              <small>Roteiro com trilha e ritmo</small>
            </Link>
            <Link href="/admin/documentos" className={h.quickTile}>
              <span className={h.quickTileIcon}><PagesIcon /></span>
              <strong>Documentos</strong>
              <small>Aulas, notas e repertórios</small>
            </Link>
          </section>

          <div className={h.twoCol}>
            {/* Continuar de onde parou */}
            <section className={h.card} aria-labelledby="home-recent-title">
              <div className={h.cardHead}>
                <h2 id="home-recent-title">Continuar criando</h2>
                <Link href="/admin/estudio">Ver todos ({studioPosts.length}) →</Link>
              </div>
              {!posts ? (
                <Skeleton kind="rows" count={3} label="Carregando posts recentes" />
              ) : studioPosts.length === 0 ? (
                <p className={h.emptyText}>Você ainda não criou posts. Comece por um modelo ou anote uma ideia acima.</p>
              ) : (
                <ul className={h.recentList}>
                  {studioPosts.slice(0, 5).map(post => {
                    const count = post.studioDoc?.canvas?.slides?.length ?? post.slides.length ?? 0;
                    const aspect = post.studioDoc?.aspect === "story" ? "Stories 9:16" : "Post 4:5";
                    return (
                      <li key={post.id}>
                        <Link href={`/admin/estudio/${encodeURIComponent(post.id)}`} className={h.recentRow}>
                          <span className={h.recentMain}>
                            <strong>{post.title}</strong>
                            <span>{count} {count === 1 ? "página" : "páginas"} · {aspect}</span>
                          </span>
                          <span className={h.datePill}>{formatDayShort(post.updatedAt)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Agenda da semana + Saúde das conexões */}
            <div style={{ display: "grid", gap: 16 }}>
              <section className={h.card} aria-labelledby="home-week-title">
                <div className={h.cardHead}>
                  <h2 id="home-week-title">Próximos 7 dias</h2>
                  <Link href="/admin/calendario">Abrir calendário →</Link>
                </div>
                {!posts ? (
                  <Skeleton kind="rows" count={2} label="Carregando calendário" />
                ) : upcomingWeek.length === 0 ? (
                  <p className={h.emptyText}>
                    Nenhum post planejado para esta semana.{unscheduledCount > 0 ? ` Você tem ${unscheduledCount} sem data.` : ""}
                  </p>
                ) : (
                  <ul className={h.weekList}>
                    {upcomingWeek.slice(0, 5).map(post => (
                      <li key={post.id}>
                        <Link href={`/admin/estudio/${encodeURIComponent(post.id)}`} className={h.recentRow}>
                          <span className={h.recentMain}>
                            <strong>{post.title}</strong>
                            <span>{post.plannedDate === todayIso ? "Hoje" : "Planejado"}</span>
                          </span>
                          <span className={h.datePill}>{formatDayShort(post.plannedDate)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={h.card} aria-labelledby="home-health-title">
                <div className={h.cardHead}>
                  <h2 id="home-health-title">Conexões do estúdio</h2>
                  <Link href="/admin/chaves">Gerenciar →</Link>
                </div>
                <ul className={h.alertList}>
                  <li className={h.alertRow} data-tone={aiProvider ? "good" : "warn"}>
                    <span>
                      <i className={h.statusDot} style={{ background: aiProvider ? "var(--good)" : "var(--warn)" }} />
                      {aiProvider ? `IA ativa (${aiProvider})` : "Nenhuma chave de IA configurada"}
                    </span>
                    {!aiProvider ? <Link href="/admin/chaves" className={`${styles.button} ${styles.small}`}>Conectar</Link> : null}
                  </li>
                  <li className={h.alertRow} data-tone={google?.connected ? "good" : undefined}>
                    <span>
                      <i className={h.statusDot} style={{ background: google?.connected ? "var(--good)" : "var(--faint)" }} />
                      {google?.connected ? `Google Calendar (${google.email || "conectado"})` : "Google Calendar não conectado"}
                    </span>
                    <Link href="/admin/integracoes/google" className={`${styles.button} ${styles.small}`}>
                      <CalendarIcon />{google?.connected ? "Ver" : "Conectar"}
                    </Link>
                  </li>
                  <li className={h.alertRow} data-tone={(zernio?.accounts?.length ?? 0) > 0 ? "good" : undefined}>
                    <span>
                      <i className={h.statusDot} style={{ background: (zernio?.accounts?.length ?? 0) > 0 ? "var(--good)" : "var(--faint)" }} />
                      {(zernio?.accounts?.length ?? 0) > 0
                        ? `Instagram conectado (${zernio!.accounts!.length} ${zernio!.accounts!.length === 1 ? "conta" : "contas"})`
                        : "Instagram (Zernio) aguardando conexão"}
                    </span>
                    <Link href="/admin/integracoes/zernio" className={`${styles.button} ${styles.small}`}>
                      {(zernio?.accounts?.length ?? 0) > 0 ? "Ver" : "Conectar"}
                    </Link>
                  </li>
                </ul>
              </section>
            </div>
          </div>
        </div>
      </div>
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
